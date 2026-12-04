import { Hono } from "hono"
import { createAuthController } from "@/controllers/auth.controller"
import { createFolderController } from "@/controllers/folder.controller"
import { createMemberController } from "@/controllers/member.controller"
import { createProjectController, createProjectDetailController } from "@/controllers/project.controller"
import { createRequestController } from "@/controllers/request.controller"
import { createTreeController } from "@/controllers/tree.controller"
import { createAdminUserController } from "@/controllers/user.controller"

export const appRoutes = new Hono()
  .route('/auth', createAuthController())
  .route('/admin/users', createAdminUserController())
  .route('/projects', createProjectController())
  .route('/projects/:projectId', createProjectDetailController())
  .route('/projects/:projectId/tree', createTreeController())
  .route('/projects/:projectId/members', createMemberController())
  .route('/projects/:projectId/folders', createFolderController())
  .route('/projects/:projectId/requests', createRequestController())
