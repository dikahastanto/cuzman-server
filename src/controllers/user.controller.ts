import { superAdminFactory } from "@/lib/factory/super-admin.factory"
import { sendSuccess } from "@/lib/response"
import { customValidator } from "@/middlewares/validation.middleware"
import {
  UserCreateSchema,
  UserEditSchema,
  UserListQuerySchema,
  UserResetPasswordSchema,
  UserStatusSchema
} from "@/schemas/user.schema"
import {
  createUserService,
  editUserService,
  listUserService,
  resetUserPasswordService,
  updateUserStatusService
} from "@/services/user/user.service"

export const createAdminUserController = () =>
  superAdminFactory()
    .get(
      '/',
      customValidator(
        'query',
        UserListQuerySchema
      ),
      async (c) => {
        const query = c.req.valid('query')

        const { data, pagination } = await listUserService(query)

        return c.json(sendSuccess({ message: 'Berhasil mengambil daftar user', data, pagination }))
      }
    )
    .post(
      '/create',
      customValidator(
        'json',
        UserCreateSchema
      ),
      async (c) => {
        const data = c.req.valid('json')

        const user = await createUserService(data)

        return c.json(sendSuccess({ message: 'Berhasil membuat user', data: user }))
      }
    )
    .put(
      '/edit/:userId',
      customValidator(
        'json',
        UserEditSchema
      ),
      async (c) => {
        const data = c.req.valid('json')

        const user = await editUserService(data, c.req.param('userId'), c.get('auth').id)

        return c.json(sendSuccess({ message: 'Berhasil mengubah user', data: user }))
      }
    )
    .patch(
      '/reset-password/:userId',
      customValidator(
        'json',
        UserResetPasswordSchema
      ),
      async (c) => {
        const data = c.req.valid('json')

        const user = await resetUserPasswordService(data, c.req.param('userId'))

        return c.json(sendSuccess({ message: 'Berhasil mereset password user', data: user }))
      }
    )
    .patch(
      '/status/:userId',
      customValidator(
        'json',
        UserStatusSchema
      ),
      async (c) => {
        const data = c.req.valid('json')

        const user = await updateUserStatusService(data, c.req.param('userId'), c.get('auth').id)

        return c.json(sendSuccess({ message: 'Berhasil mengubah status user', data: user }))
      }
    )
