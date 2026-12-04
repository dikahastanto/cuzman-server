import { projectFactory } from "@/lib/factory/project.factory"
import { sendSuccess } from "@/lib/response"
import { customValidator } from "@/middlewares/validation.middleware"
import { RequestCreateSchema, RequestMoveSchema, RequestUpdateSchema } from "@/schemas/request.schema"
import {
  createRequestService,
  deleteRequestService,
  duplicateRequestService,
  getRequestService,
  moveRequestService,
  updateRequestService
} from "@/services/request/request.service"

export const createRequestController = () =>
  projectFactory()
    .post(
      '/create',
      customValidator(
        'json',
        RequestCreateSchema
      ),
      async (c) => {
        const data = c.req.valid('json')
        const project = c.get('project')
        const auth = c.get('auth')

        const request = await createRequestService(data, project.id, auth)

        return c.json(sendSuccess({ message: 'Berhasil membuat request', data: request }))
      }
    )
    .post(
      '/duplicate/:requestId',
      async (c) => {
        const project = c.get('project')
        const auth = c.get('auth')

        const request = await duplicateRequestService(c.req.param('requestId'), project.id, auth)

        return c.json(sendSuccess({ message: 'Berhasil menduplikat request', data: request }))
      }
    )
    .get(
      '/:requestId',
      async (c) => {
        const project = c.get('project')

        const request = await getRequestService(c.req.param('requestId'), project.id)

        return c.json(sendSuccess({ message: 'Berhasil mengambil request', data: request }))
      }
    )
    .put(
      '/edit/:requestId',
      customValidator(
        'json',
        RequestUpdateSchema
      ),
      async (c) => {
        const data = c.req.valid('json')
        const project = c.get('project')
        const auth = c.get('auth')

        const request = await updateRequestService(data, c.req.param('requestId'), project.id, auth)

        return c.json(sendSuccess({ message: 'Berhasil menyimpan request', data: request }))
      }
    )
    .patch(
      '/move/:requestId',
      customValidator(
        'json',
        RequestMoveSchema
      ),
      async (c) => {
        const data = c.req.valid('json')
        const project = c.get('project')

        const request = await moveRequestService(data, c.req.param('requestId'), project.id)

        return c.json(sendSuccess({ message: 'Berhasil memindahkan request', data: request }))
      }
    )
    .delete(
      '/delete/:requestId',
      async (c) => {
        const project = c.get('project')

        await deleteRequestService(c.req.param('requestId'), project.id)

        return c.json(sendSuccess({ message: 'Berhasil menghapus request' }))
      }
    )
