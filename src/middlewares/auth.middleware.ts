import { createMiddleware } from "hono/factory"
import { HTTPException } from "hono/http-exception"
import { StatusCodes } from "http-status-codes"
import { verifyJwt } from "@/lib/jwt-token"
import { prismaORM } from "@/prisma/db"
import { EnumUserRole, type IAuthPayload } from "@/types/Auth"

const unauthorized = () => new HTTPException(StatusCodes.UNAUTHORIZED, {
  message: 'Sesi tidak valid, silakan login ulang'
})

const sessionEnded = () => new HTTPException(StatusCodes.UNAUTHORIZED, {
  message: 'Sesi berakhir, silakan login lagi'
})

export const createAuthMiddleware = () =>
  createMiddleware<{
    Variables: {
      auth: IAuthPayload
      tokenIssuedAt: number | null
    }
  }>(async (c, next) => {
    const [scheme, token] = c.req.header('authorization')?.split(' ') ?? []

    if (scheme !== 'Bearer' || !token) throw unauthorized()

    const payload = await verifyJwt(token)

    if (!payload) throw unauthorized()

    const user = await prismaORM.User
      .where({ id: payload.id })
      .select('id', 'email', 'name', 'role', 'isActive', 'tokenVersion')
      .first()

    if (!user || !user.isActive || user.tokenVersion !== payload.tokenVersion) throw sessionEnded()

    c.set('auth', {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role
    })
    c.set('tokenIssuedAt', payload.iat)

    await next()
  })

export const requireSuperAdmin = createMiddleware<{
  Variables: {
    auth: IAuthPayload
  }
}>(async (c, next) => {
  if (c.get('auth').role !== EnumUserRole.SUPERADMIN) {
    throw new HTTPException(StatusCodes.FORBIDDEN, {
      message: 'Hanya superadmin yang dapat mengakses'
    })
  }

  await next()
})
