import z4 from "zod/v4"

const FolderNameSchema = z4.string({ error: 'Nama folder wajib diisi' })
  .trim()
  .min(1, 'Nama folder wajib diisi')

export const FolderSchema = z4.object({
  name: FolderNameSchema,
  parentId: z4.string().nullish()
})

export type FolderValue = z4.infer<typeof FolderSchema>

export const FolderRenameSchema = z4.object({
  name: FolderNameSchema
})

export type FolderRenameValue = z4.infer<typeof FolderRenameSchema>

export const FolderMoveSchema = z4.object({
  parentId: z4.string().nullable(),
  sortOrder: z4.number().int().min(0)
})

export type FolderMoveValue = z4.infer<typeof FolderMoveSchema>
