import { Hono } from "hono"
import { sendSuccess } from "@/lib/response"
import { createAuthMiddleware } from "@/middlewares/auth.middleware"
import { customValidator } from "@/middlewares/validation.middleware"
import { ChangePasswordSchema, LoginSchema } from "@/schemas/auth.schema"
import { changePasswordService, getMeService, loginService } from "@/services/auth/auth.service"

export const createAuthController = () =>
  new Hono()
    .post(
      '/login',
      customValidator(
        'json',
        LoginSchema
      ),
      async (c) => {
        const body = c.req.valid('json')

        const data = await loginService(body)

        return c.json(sendSuccess({ message: 'Login berhasil', data }))
      }
    )
    .get(
      '/me',
      createAuthMiddleware(),
      async (c) => {
        const data = await getMeService(c.get('auth').id, c.get('tokenIssuedAt'))

        return c.json(sendSuccess({ message: 'Berhasil mengambil data user', data }))
      }
    )
    .put(
      '/password',
      createAuthMiddleware(),
      customValidator(
        'json',
        ChangePasswordSchema
      ),
      async (c) => {
        const data = c.req.valid('json')

        const result = await changePasswordService(data, c.get('auth').id)

        return c.json(sendSuccess({ message: 'Berhasil mengubah password', data: result }))
      }
    )
