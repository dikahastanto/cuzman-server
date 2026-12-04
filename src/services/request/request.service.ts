import { HTTPException } from "hono/http-exception"
import { StatusCodes } from "http-status-codes"
import { sendError } from "@/lib/response"
import { changedPositions, insertAt, lockProject, sortSiblings } from "@/lib/sort-order"
import { db, prismaORM, type DbTransaction } from "@/prisma/db"
import type { RequestCreateValue, RequestMoveValue, RequestUpdateValue } from "@/schemas/request.schema"
import type { IAuthPayload, IUserSummary } from "@/types/Auth"

const notFound = () => new HTTPException(StatusCodes.NOT_FOUND, {
  message: 'Request tidak ditemukan'
})

const folderNotFound = () => new HTTPException(StatusCodes.NOT_FOUND, {
  message: 'Folder tidak ditemukan'
})

const invalidFolder = () => new HTTPException(StatusCodes.BAD_REQUEST, {
  message: 'Folder tujuan tidak ditemukan di project ini'
})

const isFolderInProject = async (tx: DbTransaction, folderId: string, projectId: string) => {
  const folder = await tx.orm.public.Folder.where({ id: folderId, projectId }).select('id').first()

  return !!folder
}

type RequestRow = NonNullable<Awaited<ReturnType<typeof prismaORM.ApiRequest.first>>>

const toRequestDetail = (request: RequestRow, updatedBy: IUserSummary | null) => ({
  id: request.id,
  projectId: request.projectId,
  folderId: request.folderId,
  name: request.name,
  method: request.method,
  url: request.url,
  params: request.params,
  headers: request.headers,
  body: request.body,
  auth: request.auth,
  postScript: request.postScript,
  sortOrder: request.sortOrder,
  updatedAt: request.updatedAt,
  updatedBy: updatedBy && {
    id: updatedBy.id,
    name: updatedBy.name,
    email: updatedBy.email
  }
})

const findRequestDetail = async (requestId: string, projectId: string) => {
  const request = await prismaORM.ApiRequest
    .where({ id: requestId, projectId })
    .include('updatedBy', (u) => u.select('id', 'name', 'email'))
    .first()

  return request ? toRequestDetail(request, request.updatedBy) : null
}

const getNextSortOrder = async (tx: DbTransaction, projectId: string, folderId: string | null) => {
  const requests = tx.orm.public.ApiRequest.where({ projectId })
  const siblings = folderId
    ? requests.where({ folderId })
    : requests.where((r) => r.folderId.isNull())

  const { max } = await siblings.aggregate((a) => ({ max: a.max('sortOrder') }))

  return (max ?? -1) + 1
}

export const createRequestService = async (data: RequestCreateValue, projectId: string, auth: IAuthPayload) => {
  const folderId = data.folderId || null

  const request = await db.transaction(async (tx) => {
    await lockProject(tx, projectId)

    if (folderId && !(await isFolderInProject(tx, folderId, projectId))) throw folderNotFound()

    return tx.orm.public.ApiRequest.create({
      projectId,
      folderId,
      name: data.name,
      method: data.method,
      url: data.url,
      params: [],
      headers: [],
      body: { type: 'none' },
      auth: data.auth,
      sortOrder: await getNextSortOrder(tx, projectId, folderId),
      updatedById: auth.id
    })
  })

  return toRequestDetail(request, auth)
}

export const duplicateRequestService = async (requestId: string, projectId: string, auth: IAuthPayload) => {
  const request = await db.transaction(async (tx) => {
    await lockProject(tx, projectId)

    const original = await tx.orm.public.ApiRequest
      .where({ id: requestId, projectId })
      .forUpdate()
      .first()

    if (!original) throw notFound()

    const shiftSiblings = original.folderId
      ? tx.raw.sql`UPDATE "requests" SET "sort_order" = "sort_order" + 1 WHERE "project_id" = ${projectId} AND "folder_id" = ${original.folderId} AND "sort_order" > ${original.sortOrder}`
      : tx.raw.sql`UPDATE "requests" SET "sort_order" = "sort_order" + 1 WHERE "project_id" = ${projectId} AND "folder_id" IS NULL AND "sort_order" > ${original.sortOrder}`

    await tx.execute(shiftSiblings.affectedCount().build())

    return tx.orm.public.ApiRequest.create({
      projectId,
      folderId: original.folderId,
      name: `${original.name} (copy)`,
      method: original.method,
      url: original.url,
      params: original.params,
      headers: original.headers,
      body: original.body,
      auth: original.auth,
      postScript: original.postScript,
      sortOrder: original.sortOrder + 1,
      updatedById: auth.id
    })
  })

  return toRequestDetail(request, auth)
}

export const getRequestService = async (requestId: string, projectId: string) => {
  const request = await findRequestDetail(requestId, projectId)

  if (!request) throw notFound()

  return request
}

export const updateRequestService = async (data: RequestUpdateValue, requestId: string, projectId: string, auth: IAuthPayload) => {
  const updated = await prismaORM.ApiRequest
    .where({ id: requestId, projectId, updatedAt: data.updatedAt })
    .update({
      name: data.name,
      method: data.method,
      url: data.url,
      params: data.params,
      headers: data.headers,
      body: data.body,
      auth: data.auth,
      postScript: data.postScript,
      updatedById: auth.id
    })

  if (updated) return toRequestDetail(updated, auth)

  const latest = await findRequestDetail(requestId, projectId)

  if (!latest) throw notFound()

  throw new HTTPException(StatusCodes.CONFLICT, {
    res: Response.json(
      { ...sendError('Request sudah diubah oleh anggota lain'), data: latest },
      { status: StatusCodes.CONFLICT }
    )
  })
}

export const moveRequestService = async (data: RequestMoveValue, requestId: string, projectId: string) => {
  const folderId = data.folderId

  const request = await db.transaction(async (tx) => {
    await lockProject(tx, projectId)

    if (folderId && !(await isFolderInProject(tx, folderId, projectId))) throw invalidFolder()

    const requests = await tx.orm.public.ApiRequest
      .where({ projectId })
      .select('id', 'folderId', 'sortOrder')
      .all()

    const moved = requests.find((r) => r.id === requestId)

    if (!moved) throw notFound()

    const siblingsOf = (id: string | null) =>
      sortSiblings(requests.filter((r) => r.folderId === id && r.id !== requestId))

    const target = insertAt(siblingsOf(folderId), moved, data.sortOrder)
    const source = moved.folderId === folderId ? [] : siblingsOf(moved.folderId)
    const changes = [...changedPositions(source, requestId), ...changedPositions(target, requestId)]

    for (const change of changes) {
      await tx.execute(
        tx.raw.sql`UPDATE "requests" SET "sort_order" = ${change.sortOrder} WHERE "id" = ${change.id}`.affectedCount().build()
      )
    }

    const sortOrder = target.indexOf(moved)
    const placeMoved = folderId
      ? tx.raw.sql`UPDATE "requests" SET "folder_id" = ${folderId}, "sort_order" = ${sortOrder} WHERE "id" = ${requestId}`
      : tx.raw.sql`UPDATE "requests" SET "folder_id" = NULL, "sort_order" = ${sortOrder} WHERE "id" = ${requestId}`

    await tx.execute(placeMoved.affectedCount().build())

    return tx.orm.public.ApiRequest.where({ id: requestId, projectId }).first()
  })

  if (!request) throw notFound()

  return {
    id: request.id,
    folderId: request.folderId,
    name: request.name,
    method: request.method,
    sortOrder: request.sortOrder,
    updatedAt: request.updatedAt
  }
}

export const deleteRequestService = async (requestId: string, projectId: string) => {
  const request = await prismaORM.ApiRequest
    .where({ id: requestId, projectId })
    .delete()

  if (!request) throw notFound()
}
