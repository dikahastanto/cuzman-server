import { createFactory } from "hono/factory"
import { createAuthMiddleware } from "@/middlewares/auth.middleware"

export const authFactory = () =>
  createFactory()
    .createApp()
    .use('*', createAuthMiddleware())
