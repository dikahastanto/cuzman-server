import z4 from "zod/v4"

export const MemberInviteSchema = z4.object({
  email: z4.string({ error: 'Email wajib diisi' })
    .trim()
    .toLowerCase()
    .pipe(z4.email('Format email tidak valid'))
})

export type MemberInviteValue = z4.infer<typeof MemberInviteSchema>

export const TransferOwnerSchema = z4.object({
  userId: z4.string({ error: 'userId wajib diisi' }).min(1, 'userId wajib diisi')
})

export type TransferOwnerValue = z4.infer<typeof TransferOwnerSchema>
