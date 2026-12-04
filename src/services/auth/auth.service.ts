import bcrypt from "bcrypt"
import { HTTPException } from "hono/http-exception"
import { StatusCodes } from "http-status-codes"
import { env } from "@/lib/env"
import { SECONDS_PER_DAY, createAccessToken, nowInSeconds } from "@/lib/jwt-token"
import { db, prismaORM } from "@/prisma/db"
import type { ChangePasswordValue, LoginValue } from "@/schemas/auth.schema"
import type { UserRole } from "@/types/Auth"

const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', env.BCRYPT_SALT_ROUNDS)

const TOKEN_REFRESH_AFTER_SECONDS = SECONDS_PER_DAY

const invalidCredential = () => new HTTPException(StatusCodes.BAD_REQUEST, {
  message: 'Email/Password Salah!'
})

const sessionEnded = () => new HTTPException(StatusCodes.UNAUTHORIZED, {
  message: 'Sesi berakhir, silakan login lagi'
})

interface IAuthUserRow {
  id: string
  name: string
  email: string
  role: UserRole
  mustChangePassword: boolean
  tokenVersion: number
}

const toAuthUser = (user: IAuthUserRow) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  mustChangePassword: user.mustChangePassword
})

export const loginService = async (data: LoginValue) => {
  const user = await prismaORM.User.first({ email: data.email })

  const isPasswordValid = await bcrypt.compare(data.password, user?.password ?? DUMMY_HASH)

  if (!user || !isPasswordValid) throw invalidCredential()

  if (!user.isActive) {
    throw new HTTPException(StatusCodes.FORBIDDEN, {
      message: 'Akun Anda dinonaktifkan, hubungi admin'
    })
  }

  const token = await createAccessToken(user)

  return { user: toAuthUser(user), token }
}

export const getMeService = async (userId: string, tokenIssuedAt: number | null) => {
  const user = await prismaORM.User
    .where({ id: userId })
    .select('id', 'name', 'email', 'role', 'mustChangePassword', 'tokenVersion')
    .first()

  if (!user) throw sessionEnded()

  const isTokenOld = tokenIssuedAt === null || nowInSeconds() - tokenIssuedAt > TOKEN_REFRESH_AFTER_SECONDS
  const token = isTokenOld ? await createAccessToken(user) : null

  return { user: toAuthUser(user), token }
}

export const changePasswordService = async (data: ChangePasswordValue, userId: string) => {
  const user = await db.transaction(async (tx) => {
    const current = await tx.orm.public.User.where({ id: userId }).forUpdate().first()

    if (!current) throw sessionEnded()

    if (!(await bcrypt.compare(data.currentPassword, current.password))) {
      throw new HTTPException(StatusCodes.BAD_REQUEST, {
        message: 'Password lama salah'
      })
    }

    if (await bcrypt.compare(data.newPassword, current.password)) {
      throw new HTTPException(StatusCodes.BAD_REQUEST, {
        message: 'Password baru tidak boleh sama dengan password lama'
      })
    }

    return tx.orm.public.User
      .where({ id: userId })
      .update({
        password: await bcrypt.hash(data.newPassword, env.BCRYPT_SALT_ROUNDS),
        mustChangePassword: false,
        tokenVersion: current.tokenVersion + 1
      })
  })

  if (!user) throw sessionEnded()

  const token = await createAccessToken(user)

  return { user: toAuthUser(user), token }
}
