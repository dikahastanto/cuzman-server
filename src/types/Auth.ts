import type { Models } from "@/prisma/contract"

export const EnumUserRole = {
  SUPERADMIN: 'SUPERADMIN',
  USER: 'USER'
} as const satisfies Record<
  Models.public_User['role'],
  Models.public_User['role']
>

export type UserRole = (typeof EnumUserRole)[keyof typeof EnumUserRole]

export interface IUserSummary {
  id: string
  email: string
  name: string
}

export interface IAuthPayload extends IUserSummary {
  role: UserRole
}

export interface ITokenUser extends IUserSummary {
  tokenVersion: number
}

export interface IAuthToken extends ITokenUser {
  iat: number | null
  exp: number
}
