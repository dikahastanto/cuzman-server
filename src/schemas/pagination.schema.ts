import z4 from "zod/v4"

export const PaginationSchema = z4.object({
  page: z4.coerce.number().int().min(1).default(1),
  limit: z4.coerce.number().int().min(1).max(100).default(10),
  search: z4.string().trim().optional()
})

export type PaginationValue = z4.infer<typeof PaginationSchema>

export const getPaginationOffset = ({ page, limit }: PaginationValue) =>
  (page - 1) * limit

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export const buildPaginationMeta = (
  { page, limit }: PaginationValue,
  total: number
): PaginationMeta => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit)
})
