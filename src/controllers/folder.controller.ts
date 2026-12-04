import { projectFactory } from "@/lib/factory/project.factory"
import { sendSuccess } from "@/lib/response"
import { customValidator } from "@/middlewares/validation.middleware"
import { FolderMoveSchema, FolderRenameSchema, FolderSchema } from "@/schemas/folder.schema"
import {
  createFolderService,
  deleteFolderService,
  moveFolderService,
  renameFolderService
} from "@/services/folder/folder.service"

export const createFolderController = () =>
  projectFactory()
    .post(
      '/create',
      customValidator(
        'json',
        FolderSchema
      ),
      async (c) => {
        const data = c.req.valid('json')
        const project = c.get('project')

        const folder = await createFolderService(data, project.id)

        return c.json(sendSuccess({ message: 'Berhasil membuat folder', data: folder }))
      }
    )
    .put(
      '/edit/:folderId',
      customValidator(
        'json',
        FolderRenameSchema
      ),
      async (c) => {
        const data = c.req.valid('json')
        const project = c.get('project')

        const folder = await renameFolderService(data, c.req.param('folderId'), project.id)

        return c.json(sendSuccess({ message: 'Berhasil mengubah folder', data: folder }))
      }
    )
    .patch(
      '/move/:folderId',
      customValidator(
        'json',
        FolderMoveSchema
      ),
      async (c) => {
        const data = c.req.valid('json')
        const project = c.get('project')

        const folder = await moveFolderService(data, c.req.param('folderId'), project.id)

        return c.json(sendSuccess({ message: 'Berhasil memindahkan folder', data: folder }))
      }
    )
    .delete(
      '/delete/:folderId',
      async (c) => {
        const project = c.get('project')

        await deleteFolderService(c.req.param('folderId'), project.id)

        return c.json(sendSuccess({ message: 'Berhasil menghapus folder' }))
      }
    )
