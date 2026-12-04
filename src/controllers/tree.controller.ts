import { projectFactory } from "@/lib/factory/project.factory"
import { sendSuccess } from "@/lib/response"
import { getTreeService } from "@/services/folder/folder.service"

export const createTreeController = () =>
  projectFactory()
    .get(
      '/',
      async (c) => {
        const project = c.get('project')

        const tree = await getTreeService(project.id)

        return c.json(sendSuccess({ message: 'Berhasil mengambil isi project', data: tree }))
      }
    )
