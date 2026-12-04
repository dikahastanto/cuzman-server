# Cuzman Server

The backend for [Cuzman](https://github.com/<username>/cuzman-client), a self-hosted desktop API client for teams. It stores users, projects, folders and requests, and controls who can see and change them.

Cuzman Server is built to run inside your organization. There is no public sign-up: a superadmin creates every account.

## Features

- **Projects shared by a team.** Each project has exactly one owner and any number of members.
- **Nested folders and requests**, with drag-and-drop ordering.
- **Project-level authorization** (Bearer, Basic, API key) that every request can inherit.
- **Post-response scripts** stored with each request.
- **Edit conflict detection.** Saving a request that someone else changed in the meantime returns `409`.
- **User management by superadmin**: create, edit, reset password, activate and deactivate accounts.
- **Long-lived sessions** with a sliding JWT and instant revocation through `tokenVersion`.

Variables (`{{base_url}}`, `{{token}}`, …) are deliberately **not** stored on the server. Each user keeps their own values, encrypted on their own computer by the desktop client.

## Tech stack

| Part | Choice |
|---|---|
| Runtime | Node.js 24+, ESM, TypeScript |
| Framework | [Hono](https://hono.dev) on `@hono/node-server` |
| Database | PostgreSQL 15+ |
| ORM | Prisma ORM 8 (`src/prisma/contract.prisma`) |
| Validation | zod v4 |
| Auth | JWT (`hono/jwt`) and bcrypt |

## Requirements

- Node.js 24 or later
- pnpm
- PostgreSQL 15 or later

## Getting started

```bash
git clone https://github.com/<username>/cuzman-server.git
cd cuzman-server
pnpm install
cp .env.example .env
```

Fill in `.env` (see [Environment variables](#environment-variables)), then create the database schema and the first superadmin:

```bash
pnpm db:migrate
pnpm db:seed
pnpm dev
```

The server listens on `http://localhost:3000` by default. Log in from the desktop client with the `SUPERADMIN_EMAIL` and `SUPERADMIN_PASSWORD` you set.

## Environment variables

| Name | Required | Default | Description |
|---|---|---|---|
| `NODE_ENV` | yes | | `DEVELOPMENT` or `PRODUCTION` |
| `PORT` | no | `3000` | HTTP port |
| `DATABASE_URL` | yes | | PostgreSQL connection string |
| `BCRYPT_SALT_ROUNDS` | no | `12` | Cost factor for password hashing |
| `JWT_SECRET` | yes | | Long random string used to sign tokens |
| `JWT_ALGORITHM` | no | `HS256` | JWT signing algorithm |
| `TOKEN_TTL_DAYS` | no | `30` | Days a token stays valid without use |
| `SUPERADMIN_NAME` | yes | | Name of the seeded superadmin |
| `SUPERADMIN_EMAIL` | yes | | Email of the seeded superadmin |
| `SUPERADMIN_PASSWORD` | yes | | Initial password (min. 8 characters) |

The seeder only creates the superadmin when the email does not exist yet, and never overwrites an existing password.

Generate a strong `JWT_SECRET` with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Start the server in watch mode |
| `pnpm build` | Compile for production |
| `pnpm start` | Run the compiled server |
| `pnpm db:emit` | Regenerate the contract after editing `contract.prisma` |
| `pnpm db:plan <name>` | Plan a migration from contract changes |
| `pnpm db:migrate` | Apply pending migrations |
| `pnpm db:seed` | Create the superadmin |
| `pnpm exec tsc --noEmit` | Type-check |

## Roles and permissions

There are two global roles and two project roles.

**Global roles**

| Action | Superadmin | User |
|---|---|---|
| Manage user accounts | ✓ | |
| Create projects | ✓ | ✓ |
| Change own password | ✓ | ✓ |

A superadmin does **not** see other people's projects automatically. They join a project only when invited, like everyone else.

**Project roles**

| Action | Owner | Member |
|---|---|---|
| View and run requests | ✓ | ✓ |
| Create, edit, move and delete folders and requests | ✓ | ✓ |
| Rename the project, change its description and authorization | ✓ | ✓ |
| Delete the project | ✓ | ✓ |
| Invite and remove members | ✓ | |
| Transfer ownership | ✓ | |
| Leave the project | | ✓ |

Users who are not part of a project get `404`, so the project's existence is not revealed.

## Authentication

- `POST /auth/login` returns a JWT. Send it as `Authorization: Bearer <token>`.
- `GET /auth/me` returns a fresh token once the current one is more than a day old. A client that opens at least once every `TOKEN_TTL_DAYS` days stays signed in.
- Changing or resetting a password, or deactivating an account, increments `tokenVersion`. Every existing token for that user stops working immediately.
- Accounts created or reset by a superadmin must change their password at next login.

## API overview

All responses are JSON: `{ "message": string, "data": ..., "pagination"?: ... }`. Errors return `{ "message": string }` with the matching status code.

| Method | Path | Access |
|---|---|---|
| POST | `/auth/login` | public |
| GET | `/auth/me` | signed in |
| PUT | `/auth/password` | signed in |
| GET | `/admin/users` | superadmin |
| POST | `/admin/users/create` | superadmin |
| PUT | `/admin/users/edit/:userId` | superadmin |
| PATCH | `/admin/users/reset-password/:userId` | superadmin |
| PATCH | `/admin/users/status/:userId` | superadmin |
| GET | `/projects` | signed in |
| POST | `/projects/create` | signed in |
| GET | `/projects/:projectId` | member |
| PUT | `/projects/:projectId/edit` | member |
| PUT | `/projects/:projectId/auth` | member |
| DELETE | `/projects/:projectId/delete` | member |
| POST | `/projects/:projectId/leave` | member (not owner) |
| PATCH | `/projects/:projectId/transfer-owner` | owner |
| GET | `/projects/:projectId/members` | member |
| POST | `/projects/:projectId/members/invite` | owner |
| DELETE | `/projects/:projectId/members/remove/:userId` | owner |
| GET | `/projects/:projectId/tree` | member |
| POST | `/projects/:projectId/folders/create` | member |
| PUT | `/projects/:projectId/folders/edit/:folderId` | member |
| PATCH | `/projects/:projectId/folders/move/:folderId` | member |
| DELETE | `/projects/:projectId/folders/delete/:folderId` | member |
| POST | `/projects/:projectId/requests/create` | member |
| GET | `/projects/:projectId/requests/:requestId` | member |
| PUT | `/projects/:projectId/requests/edit/:requestId` | member |
| PATCH | `/projects/:projectId/requests/move/:requestId` | member |
| POST | `/projects/:projectId/requests/duplicate/:requestId` | member |
| DELETE | `/projects/:projectId/requests/delete/:requestId` | member |

## Project structure

```
src/
  index.ts            app entry, error handler
  routes/             route registration
  controllers/        request validation and responses
  services/           business logic and database queries
  schemas/            zod schemas
  middlewares/        auth, superadmin, project access, validation
  lib/                env, JWT, response helpers, factories
  types/              shared types and enums
  prisma/             contract, client, seeders
migrations/           generated migrations
```

## Deployment

1. Set `NODE_ENV=PRODUCTION` and a strong `JWT_SECRET`.
2. Run `pnpm build`, `pnpm db:migrate`, `pnpm db:seed`, then `pnpm start` under a process manager such as systemd or PM2.
3. Put it behind a reverse proxy (Nginx, Caddy) with HTTPS. Tokens travel in headers, so never expose the server over plain HTTP outside a trusted network.
4. Point the desktop client to your server URL when you build it (see the client README).

## Contributing

Issues and pull requests are welcome.

- Code style: no semicolons, no comments in code, single quotes for strings, arrow functions with named exports, kebab-case file names. See `CLAUDE.md` for the full conventions.
- Keep controllers thin: validation and response only. Logic and queries belong in services.
- Error messages returned to users are written in Indonesian.
- Run `pnpm exec tsc --noEmit` before opening a pull request.

## License

[MIT](LICENSE)