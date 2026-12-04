import { or } from "@prisma/orm-postgres/orm-client"
import { HTTPException } from "hono/http-exception"
import { StatusCodes } from "http-status-codes"
import { sendError } from "@/lib/response"
import { db, prismaORM } from "@/prisma/db"
import { buildPaginationMeta, getPaginationOffset, type PaginationValue } from "@/schemas/pagination.schema"
import type { ProjectValue } from "@/schemas/project.schema"
import type { ProjectAuthUpdateValue } from "@/schemas/project.schema"
import { EnumProjectRole, type IProjectAccess } from "@/types/Project"

const notFound = () => new HTTPException(StatusCodes.NOT_FOUND, {
  message: 'Project tidak ditemukan'
})

const getMyRole = (ownerId: string, userId: string) =>
  ownerId === userId ? EnumProjectRole.owner : EnumProjectRole.member

const escapeLike = (value: string) => value.replace(/[\\%_]/g, '\\$&')

const accessibleProjects = (userId: string) =>
  prismaORM.Project.where((p) => or(
    p.ownerId.eq(userId),
    p.members.some((m) => m.userId.eq(userId))
  ))

export const findAccessibleProjectService = async (projectId: string, userId: string): Promise<IProjectAccess | null> => {
  const project = await accessibleProjects(userId)
    .where({ id: projectId })
    .select('id', 'ownerId')
    .first()

  if (!project) return null

  return {
    id: project.id,
    ownerId: project.ownerId,
    myRole: getMyRole(project.ownerId, userId)
  }
}

export const listProjectService = async (query: PaginationValue, userId: string) => {
  const projects = query.search
    ? accessibleProjects(userId).where((p) => p.name.ilike(`%${escapeLike(query.search!)}%`))
    : accessibleProjects(userId)

  const [rows, { total }] = await Promise.all([
    projects
      .select('id', 'name', 'description', 'ownerId', 'updatedAt')
      .include('members', (m) => m.count())
      .orderBy([(p) => p.updatedAt.desc(), (p) => p.id.desc()])
      .limit(query.limit)
      .offset(getPaginationOffset(query))
      .all(),
    projects.aggregate((a) => ({ total: a.count() }))
  ])

  const data = rows.map((project) => ({
    id: project.id,
    name: project.name,
    description: project.description,
    myRole: getMyRole(project.ownerId, userId),
    memberCount: project.members + 1,
    updatedAt: project.updatedAt
  }))

  return { data, pagination: buildPaginationMeta(query, total) }
}

export const createProjectService = async (data: ProjectValue, userId: string) => {
  const project = await prismaORM.Project.create({
    name: data.name,
    description: data.description || null,
    ownerId: userId
  })

  return {
    id: project.id,
    name: project.name,
    description: project.description,
    ownerId: project.ownerId,
    myRole: EnumProjectRole.owner,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt
  }
}

const findProjectDetail = async (access: IProjectAccess) => {
  const project = await prismaORM.Project
    .where({ id: access.id })
    .include('members', (m) => m.count())
    .first()

  if (!project) return null

  return {
    id: project.id,
    name: project.name,
    description: project.description,
    ownerId: project.ownerId,
    myRole: access.myRole,
    memberCount: project.members + 1,
    auth: project.auth,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt
  }
}

export const getProjectService = async (access: IProjectAccess) => {
  const project = await findProjectDetail(access)

  if (!project) throw notFound()

  return project
}

export const updateProjectService = async (data: ProjectValue, access: IProjectAccess) => {
  const project = await prismaORM.Project
    .where({ id: access.id })
    .update({
      name: data.name,
      description: data.description || null
    })

  if (!project) throw notFound()

  return {
    id: project.id,
    name: project.name,
    description: project.description,
    ownerId: project.ownerId,
    myRole: access.myRole,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt
  }
}

export const updateProjectAuthService = async (data: ProjectAuthUpdateValue, access: IProjectAccess) => {
  const updated = await prismaORM.Project
    .where({ id: access.id, updatedAt: data.updatedAt })
    .update({ auth: data.auth })

  const latest = await findProjectDetail(access)

  if (!latest) throw notFound()

  if (updated) return latest

  throw new HTTPException(StatusCodes.CONFLICT, {
    res: Response.json(
      { ...sendError('Auth project sudah diubah oleh anggota lain'), data: latest },
      { status: StatusCodes.CONFLICT }
    )
  })
}

export const deleteProjectService = async (projectId: string) => {
  await db.transaction(async (tx) => {
    const orm = tx.orm.public

    const project = await orm.Project.where({ id: projectId }).forUpdate().first()

    if (!project) throw notFound()

    const folders = await orm.Folder.where({ projectId }).aggregate((a) => ({ total: a.count() }))
    const requests = await orm.ApiRequest.where({ projectId }).aggregate((a) => ({ total: a.count() }))

    if (folders.total + requests.total > 0) {
      throw new HTTPException(StatusCodes.BAD_REQUEST, {
        message: 'Project tidak dapat dihapus karena masih berisi folder atau request'
      })
    }

    await orm.Project.where({ id: projectId }).deleteAll()
  })
}
