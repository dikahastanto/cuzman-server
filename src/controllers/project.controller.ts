import { authFactory } from "@/lib/factory/auth.factory"
import { projectFactory } from "@/lib/factory/project.factory"
import { sendSuccess } from "@/lib/response"
import { requireProjectOwner } from "@/middlewares/project-access.middleware"
import { customValidator } from "@/middlewares/validation.middleware"
import { TransferOwnerSchema } from "@/schemas/member.schema"
import { PaginationSchema } from "@/schemas/pagination.schema"
import { ProjectAuthUpdateSchema, ProjectSchema } from "@/schemas/project.schema"
import {
  createProjectService,
  deleteProjectService,
  getProjectService,
  listProjectService,
  updateProjectAuthService,
  updateProjectService
} from "@/services/project/project.service"
import { leaveProjectService, transferOwnerService } from "@/services/member/member.service"

export const createProjectController = () =>
  authFactory()
    .get(
      '/',
      customValidator(
        'query',
        PaginationSchema
      ),
      async (c) => {
        const query = c.req.valid('query')
        const auth = c.get('auth')

        const { data, pagination } = await listProjectService(query, auth.id)

        return c.json(sendSuccess({ message: 'Berhasil mengambil daftar project', data, pagination }))
      }
    )
    .post(
      '/create',
      customValidator(
        'json',
        ProjectSchema
      ),
      async (c) => {
        const data = c.req.valid('json')
        const auth = c.get('auth')

        const project = await createProjectService(data, auth.id)

        return c.json(sendSuccess({ message: 'Berhasil membuat project', data: project }))
      }
    )

export const createProjectDetailController = () =>
  projectFactory()
    .get(
      '/',
      async (c) => {
        const project = await getProjectService(c.get('project'))

        return c.json(sendSuccess({ message: 'Berhasil mengambil project', data: project }))
      }
    )
    .put(
      '/edit',
      customValidator(
        'json',
        ProjectSchema
      ),
      async (c) => {
        const data = c.req.valid('json')

        const project = await updateProjectService(data, c.get('project'))

        return c.json(sendSuccess({ message: 'Berhasil mengubah project', data: project }))
      }
    )
    .put(
      '/auth',
      customValidator(
        'json',
        ProjectAuthUpdateSchema
      ),
      async (c) => {
        const data = c.req.valid('json')

        const project = await updateProjectAuthService(data, c.get('project'))

        return c.json(sendSuccess({ message: 'Berhasil mengubah authorization project', data: project }))
      }
    )
    .delete(
      '/delete',
      async (c) => {
        await deleteProjectService(c.get('project').id)

        return c.json(sendSuccess({ message: 'Berhasil menghapus project' }))
      }
    )
    .post(
      '/leave',
      async (c) => {
        await leaveProjectService(c.get('project'), c.get('auth').id)

        return c.json(sendSuccess({ message: 'Berhasil keluar dari project' }))
      }
    )
    .patch(
      '/transfer-owner',
      requireProjectOwner,
      customValidator(
        'json',
        TransferOwnerSchema
      ),
      async (c) => {
        const data = c.req.valid('json')

        await transferOwnerService(data, c.get('project'))

        return c.json(sendSuccess({ message: 'Berhasil transfer kepemilikan project' }))
      }
    )
