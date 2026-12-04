import { HTTPException } from "hono/http-exception"
import { StatusCodes } from "http-status-codes"
import { db, prismaORM } from "@/prisma/db"
import type { MemberInviteValue, TransferOwnerValue } from "@/schemas/member.schema"
import { EnumProjectRole, type IProjectAccess } from "@/types/Project"

const memberNotFound = () => new HTTPException(StatusCodes.NOT_FOUND, {
  message: 'User bukan anggota project'
})

export const listMemberService = async (projectId: string) => {
  const [project, members] = await Promise.all([
    prismaORM.Project
      .where({ id: projectId })
      .select('id', 'createdAt')
      .include('owner', (u) => u.select('id', 'name', 'email'))
      .first(),
    prismaORM.ProjectMember
      .where({ projectId })
      .include('user', (u) => u.select('id', 'name', 'email'))
      .orderBy([(m) => m.joinedAt.asc(), (m) => m.id.asc()])
      .all()
  ])

  if (!project) {
    throw new HTTPException(StatusCodes.NOT_FOUND, {
      message: 'Project tidak ditemukan'
    })
  }

  return [
    { user: project.owner, role: EnumProjectRole.owner, joinedAt: project.createdAt },
    ...members.map((member) => ({
      user: member.user,
      role: EnumProjectRole.member,
      joinedAt: member.joinedAt
    }))
  ]
}

export const inviteMemberService = async (data: MemberInviteValue, access: IProjectAccess) => {
  const user = await prismaORM.User
    .where({ email: data.email })
    .select('id', 'name', 'email')
    .first()

  if (!user) {
    throw new HTTPException(StatusCodes.NOT_FOUND, {
      message: 'User belum terdaftar'
    })
  }

  const existing = await prismaORM.ProjectMember
    .where({ projectId: access.id, userId: user.id })
    .select('id')
    .first()

  if (user.id === access.ownerId || existing) {
    throw new HTTPException(StatusCodes.BAD_REQUEST, {
      message: 'User sudah menjadi anggota project'
    })
  }

  const member = await prismaORM.ProjectMember.create({
    projectId: access.id,
    userId: user.id
  })

  return { user, role: EnumProjectRole.member, joinedAt: member.joinedAt }
}

export const removeMemberService = async (userId: string, access: IProjectAccess) => {
  if (userId === access.ownerId) {
    throw new HTTPException(StatusCodes.BAD_REQUEST, {
      message: 'Owner tidak bisa mengeluarkan dirinya sendiri'
    })
  }

  const member = await prismaORM.ProjectMember
    .where({ projectId: access.id, userId })
    .delete()

  if (!member) throw memberNotFound()
}

export const leaveProjectService = async (access: IProjectAccess, userId: string) => {
  if (access.myRole === EnumProjectRole.owner) {
    throw new HTTPException(StatusCodes.BAD_REQUEST, {
      message: 'Owner harus transfer kepemilikan sebelum keluar dari project'
    })
  }

  const member = await prismaORM.ProjectMember
    .where({ projectId: access.id, userId })
    .delete()

  if (!member) throw memberNotFound()
}

export const transferOwnerService = async (data: TransferOwnerValue, access: IProjectAccess) => {
  await db.transaction(async (tx) => {
    const orm = tx.orm.public

    const project = await orm.Project
      .where({ id: access.id, ownerId: access.ownerId })
      .forUpdate()
      .first()

    if (!project) {
      throw new HTTPException(StatusCodes.FORBIDDEN, {
        message: 'Hanya owner yang dapat melakukan aksi ini'
      })
    }

    const target = await orm.ProjectMember
      .where({ projectId: access.id, userId: data.userId })
      .select('id')
      .first()

    if (!target) throw memberNotFound()

    await orm.ProjectMember.where({ id: target.id }).deleteAll()
    await orm.Project.where({ id: access.id }).updateAll({ ownerId: data.userId })
    await orm.ProjectMember.create({ projectId: access.id, userId: access.ownerId })
  })
}
