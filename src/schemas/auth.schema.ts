import z4 from "zod/v4"

export const EmailSchema = z4.string({ error: 'Email wajib diisi' })
  .trim()
  .toLowerCase()
  .pipe(z4.email('Format email tidak valid'))

export const LoginSchema = z4.object({
  email: EmailSchema,
  password: z4.string({ error: 'Password wajib diisi' })
    .min(1, 'Password wajib diisi')
})

export type LoginValue = z4.infer<typeof LoginSchema>

export const PasswordSchema = z4.string({ error: 'Password wajib diisi' })
  .min(8, 'Password minimal 8 karakter')

export const ChangePasswordSchema = z4.object({
  currentPassword: z4.string({ error: 'Password lama wajib diisi' })
    .min(1, 'Password lama wajib diisi'),
  newPassword: PasswordSchema
})

export type ChangePasswordValue = z4.infer<typeof ChangePasswordSchema>
