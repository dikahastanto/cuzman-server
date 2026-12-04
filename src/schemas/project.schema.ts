import z4 from "zod/v4"
import { ProjectAuthSchema } from "@/schemas/request.schema"

export const ProjectSchema = z4.object({
  name: z4.string({ error: 'Nama project wajib diisi' })
    .trim()
    .min(1, 'Nama project wajib diisi'),
  description: z4.string().trim().nullish()
})

export type ProjectValue = z4.infer<typeof ProjectSchema>

export const ProjectAuthUpdateSchema = z4.object({
  auth: ProjectAuthSchema,
  updatedAt: z4.string({ error: 'updatedAt wajib diisi' }).min(1, 'updatedAt wajib diisi')
})

export type ProjectAuthUpdateValue = z4.infer<typeof ProjectAuthUpdateSchema>
