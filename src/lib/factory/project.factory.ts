import { createFactory } from "hono/factory"
import { createAuthMiddleware } from "@/middlewares/auth.middleware"
import { createProjectAccessMiddleware } from "@/middlewares/project-access.middleware"

export const projectFactory = () =>
  createFactory()
    .createApp()
    .use('*', createAuthMiddleware())
    .use('*', createProjectAccessMiddleware())
