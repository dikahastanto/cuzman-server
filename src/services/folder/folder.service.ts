import { HTTPException } from "hono/http-exception"
import { StatusCodes } from "http-status-codes"
import { changedPositions, insertAt, lockProject, sortSiblings } from "@/lib/sort-order"
import { db, prismaORM, type DbTransaction } from "@/prisma/db"
import type { FolderMoveValue, FolderRenameValue, FolderValue } from "@/schemas/folder.schema"

const notFound = () => new HTTPException(StatusCodes.NOT_FOUND, {
  message: 'Folder tidak ditemukan'
})

const parentNotFound = () => new HTTPException(StatusCodes.NOT_FOUND, {
  message: 'Folder induk tidak ditemukan'
})

const toFolder = (folder: { id: string, projectId: string, parentId: string | null, name: string, sortOrder: number }) => ({
  id: folder.id,
  projectId: folder.projectId,
  parentId: folder.parentId,
  name: folder.name,
  sortOrder: folder.sortOrder
})

const invalidParent = () => new HTTPException(StatusCodes.BAD_REQUEST, {
  message: 'Folder tujuan tidak ditemukan di project ini'
})

const getNextSortOrder = async (tx: DbTransaction, projectId: string, parentId: string | null) => {
  const folders = tx.orm.public.Folder.where({ projectId })
  const siblings = parentId
    ? folders.where({ parentId })
    : folders.where((f) => f.parentId.isNull())

  const { max } = await siblings.aggregate((a) => ({ max: a.max('sortOrder') }))

  return (max ?? -1) + 1
}

export const getTreeService = async (projectId: string) => {
  const [folders, requests] = await Promise.all([
    prismaORM.Folder
      .where({ projectId })
      .select('id', 'projectId', 'parentId', 'name', 'sortOrder')
      .orderBy([(f) => f.sortOrder.asc(), (f) => f.id.asc()])
      .all(),
    prismaORM.ApiRequest
      .where({ projectId })
      .select('id', 'folderId', 'name', 'method', 'sortOrder')
      .orderBy([(r) => r.sortOrder.asc(), (r) => r.id.asc()])
      .all()
  ])

  return { folders, requests }
}

export const createFolderService = async (data: FolderValue, projectId: string) => {
  const parentId = data.parentId || null

  const folder = await db.transaction(async (tx) => {
    await lockProject(tx, projectId)

    if (parentId) {
      const parent = await tx.orm.public.Folder.where({ id: parentId, projectId }).select('id').first()

      if (!parent) throw parentNotFound()
    }

    return tx.orm.public.Folder.create({
      projectId,
      parentId,
      name: data.name,
      sortOrder: await getNextSortOrder(tx, projectId, parentId)
    })
  })

  return toFolder(folder)
}

export const renameFolderService = async (data: FolderRenameValue, folderId: string, projectId: string) => {
  const folder = await prismaORM.Folder
    .where({ id: folderId, projectId })
    .update({ name: data.name })

  if (!folder) throw notFound()

  return toFolder(folder)
}

export const moveFolderService = async (data: FolderMoveValue, folderId: string, projectId: string) => {
  const folder = await db.transaction(async (tx) => {
    await lockProject(tx, projectId)

    const folders = await tx.orm.public.Folder
      .where({ projectId })
      .select('id', 'parentId', 'sortOrder')
      .all()

    const moved = folders.find((f) => f.id === folderId)

    if (!moved) throw notFound()

    const parentOf = new Map(folders.map((f) => [f.id, f.parentId]))
    const parentId = data.parentId

    if (parentId) {
      if (!parentOf.has(parentId)) throw invalidParent()

      for (let cursor: string | null = parentId; cursor; cursor = parentOf.get(cursor) ?? null) {
        if (cursor === folderId) {
          throw new HTTPException(StatusCodes.BAD_REQUEST, {
            message: 'Folder tidak bisa dipindah ke dirinya sendiri atau ke dalam sub-foldernya'
          })
        }
      }
    }

    const siblingsOf = (id: string | null) =>
      sortSiblings(folders.filter((f) => f.parentId === id && f.id !== folderId))

    const target = insertAt(siblingsOf(parentId), moved, data.sortOrder)
    const source = moved.parentId === parentId ? [] : siblingsOf(moved.parentId)
    const changes = [...changedPositions(source, folderId), ...changedPositions(target, folderId)]

    for (const change of changes) {
      await tx.execute(
        tx.raw.sql`UPDATE "folders" SET "sort_order" = ${change.sortOrder} WHERE "id" = ${change.id}`.affectedCount().build()
      )
    }

    return tx.orm.public.Folder
      .where({ id: folderId, projectId })
      .update({ parentId, sortOrder: target.indexOf(moved) })
  })

  if (!folder) throw notFound()

  return toFolder(folder)
}

export const deleteFolderService = async (folderId: string, projectId: string) => {
  const folder = await prismaORM.Folder
    .where({ id: folderId, projectId })
    .delete()

  if (!folder) throw notFound()
}
