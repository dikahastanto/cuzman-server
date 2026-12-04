import { serve } from "@hono/node-server"
import { Hono } from "hono"
import { cors } from "hono/cors"
import { HTTPException } from "hono/http-exception"
import { logger } from "hono/logger"
import { StatusCodes } from "http-status-codes"
import { env } from "@/lib/env"
import { sendError } from "@/lib/response"
import { appRoutes } from "@/routes/routes"

const app = new Hono()

app.use(cors())
app.use(logger())

app.route('/', appRoutes)

env.NODE_ENV != 'PRODUCTION' &&
  app.get('/', (c) => c.text(`Api Client ${env.NODE_ENV}!`))

app.notFound((c) => c.json(sendError('Endpoint tidak ditemukan'), StatusCodes.NOT_FOUND))

app.onError((err, c) => {
  if (err instanceof HTTPException) {
    return err.res ? err.getResponse() : c.json(sendError(err.message), err.status)
  }

  console.error(err)
  return c.json(sendError('Terjadi kesalahan pada server'), StatusCodes.INTERNAL_SERVER_ERROR)
})

serve(
  {
    fetch: app.fetch,
    port: env.PORT
  },
  (info) => {
    console.log(`⚡️[server]: Server berjalan di http://localhost:${info.port}`)
  }
)
