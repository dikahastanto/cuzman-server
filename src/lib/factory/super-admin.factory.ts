import { createFactory } from "hono/factory"
import { createAuthMiddleware, requireSuperAdmin } from "@/middlewares/auth.middleware"

export const superAdminFactory = () =>
  createFactory()
    .createApp()
    .use('*', createAuthMiddleware())
    .use('*', requireSuperAdmin)
