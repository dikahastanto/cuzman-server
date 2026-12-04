import { sign, verify } from "hono/jwt"
import z4 from "zod/v4"
import { env } from "@/lib/env"
import type { IAuthToken, ITokenUser } from "@/types/Auth"

export const SECONDS_PER_DAY = 60 * 60 * 24

export const nowInSeconds = () => Math.floor(Date.now() / 1000)

const AuthTokenSchema = z4.object({
  id: z4.string(),
  email: z4.string(),
  name: z4.string(),
  tokenVersion: z4.number().int(),
  iat: z4.number().nullish().transform((value) => value ?? null),
  exp: z4.number()
})

export const createAccessToken = (payload: ITokenUser) => {
  const issuedAt = nowInSeconds()

  return sign(
    {
      id: payload.id,
      email: payload.email,
      name: payload.name,
      tokenVersion: payload.tokenVersion,
      iat: issuedAt,
      exp: issuedAt + SECONDS_PER_DAY * env.TOKEN_TTL_DAYS
    },
    env.JWT_SECRET,
    env.JWT_ALGORITHM
  )
}

export const verifyJwt = async (token: string): Promise<IAuthToken | null> => {
  try {
    const payload = await verify(token, env.JWT_SECRET, env.JWT_ALGORITHM)
    const result = AuthTokenSchema.safeParse(payload)

    return result.success ? result.data : null
  } catch {
    return null
  }
}
