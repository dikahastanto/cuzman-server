import type { DbTransaction } from "@/prisma/db"

interface ISortable {
  id: string
  sortOrder: number
}

const compareSortable = (a: ISortable, b: ISortable) =>
  a.sortOrder - b.sortOrder || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)

export const sortSiblings = <T extends ISortable>(items: T[]) => [...items].sort(compareSortable)

export const insertAt = <T>(items: T[], item: T, index: number) => {
  const list = [...items]

  list.splice(Math.min(index, list.length), 0, item)

  return list
}

export const changedPositions = <T extends ISortable>(items: T[], excludeId: string) =>
  items.flatMap((item, index) =>
    item.id !== excludeId && item.sortOrder !== index ? [{ id: item.id, sortOrder: index }] : []
  )

export const lockProject = async (tx: DbTransaction, projectId: string) => {
  const project = await tx.orm.public.Project
    .where({ id: projectId })
    .select('id')
    .forUpdate()
    .first()

  return !!project
}
