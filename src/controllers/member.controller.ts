import { projectFactory } from "@/lib/factory/project.factory"
import { sendSuccess } from "@/lib/response"
import { requireProjectOwner } from "@/middlewares/project-access.middleware"
import { customValidator } from "@/middlewares/validation.middleware"
import { MemberInviteSchema } from "@/schemas/member.schema"
import {
  inviteMemberService,
  listMemberService,
  removeMemberService
} from "@/services/member/member.service"

export const createMemberController = () =>
  projectFactory()
    .get(
      '/',
      async (c) => {
        const project = c.get('project')

        const members = await listMemberService(project.id)

        return c.json(sendSuccess({ message: 'Berhasil mengambil anggota project', data: members }))
      }
    )
    .post(
      '/invite',
      requireProjectOwner,
      customValidator(
        'json',
        MemberInviteSchema
      ),
      async (c) => {
        const data = c.req.valid('json')
        const project = c.get('project')

        const member = await inviteMemberService(data, project)

        return c.json(sendSuccess({ message: 'Berhasil menambahkan anggota', data: member }))
      }
    )
    .delete(
      '/remove/:userId',
      requireProjectOwner,
      async (c) => {
        const project = c.get('project')

        await removeMemberService(c.req.param('userId'), project)

        return c.json(sendSuccess({ message: 'Berhasil mengeluarkan anggota' }))
      }
    )
