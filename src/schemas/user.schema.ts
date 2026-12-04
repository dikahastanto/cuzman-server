import z4 from "zod/v4"
import { EmailSchema, PasswordSchema } from "@/schemas/auth.schema"
import { PaginationSchema } from "@/schemas/pagination.schema"
import { EnumUserRole } from "@/types/Auth"

export const EnumUserStatus = {
  active: 'active',
  inactive: 'inactive'
} as const

const UserRoleSchema = z4.enum(EnumUserRole, { error: 'Role tidak valid' })

const UserNameSchema = z4.string({ error: 'Nama wajib diisi' })
  .trim()
  .min(1, 'Nama wajib diisi')

export const UserListQuerySchema = PaginationSchema.extend({
  role: UserRoleSchema.optional(),
  status: z4.enum(EnumUserStatus, { error: 'Status tidak valid' }).optional()
})

export type UserListQueryValue = z4.infer<typeof UserListQuerySchema>

export const UserCreateSchema = z4.object({
  name: UserNameSchema,
  email: EmailSchema,
  password: PasswordSchema,
  role: UserRoleSchema
})

export type UserCreateValue = z4.infer<typeof UserCreateSchema>

export const UserEditSchema = z4.object({
  name: UserNameSchema,
  email: EmailSchema,
  role: UserRoleSchema
})

export type UserEditValue = z4.infer<typeof UserEditSchema>

export const UserResetPasswordSchema = z4.object({
  password: PasswordSchema
})

export type UserResetPasswordValue = z4.infer<typeof UserResetPasswordSchema>

export const UserStatusSchema = z4.object({
  isActive: z4.boolean({ error: 'isActive wajib diisi' })
})

export type UserStatusValue = z4.infer<typeof UserStatusSchema>
