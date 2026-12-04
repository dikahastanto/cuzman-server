import { createMiddleware } from "hono/factory"
import { HTTPException } from "hono/http-exception"
import { StatusCodes } from "http-status-codes"
import { findAccessibleProjectService } from "@/services/project/project.service"
import type { IAuthPayload } from "@/types/Auth"
import { EnumProjectRole, type IProjectAccess } from "@/types/Project"

export const createProjectAccessMiddleware = () =>
  createMiddleware<{
    Variables: {
      auth: IAuthPayload
      project: IProjectAccess
    }
  }>(async (c, next) => {
    const projectId = c.req.param('projectId')

    if (c.get('project')?.id === projectId) return next()

    const project = projectId
      ? await findAccessibleProjectService(projectId, c.get('auth').id)
      : null

    if (!project) {
      throw new HTTPException(StatusCodes.NOT_FOUND, {
        message: 'Project tidak ditemukan'
      })
    }

    c.set('project', project)

    await next()
  })

export const requireProjectOwner = createMiddleware<{
  Variables: {
    project: IProjectAccess
  }
}>(async (c, next) => {
  if (c.get('project').myRole !== EnumProjectRole.owner) {
    throw new HTTPException(StatusCodes.FORBIDDEN, {
      message: 'Hanya owner yang dapat melakukan aksi ini'
    })
  }

  await next()
})
