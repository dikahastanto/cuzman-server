import z4 from "zod/v4"
import { EnumHttpMethod } from "@/types/Request"

export const HttpMethodSchema = z4.enum(EnumHttpMethod)

export const KeyValueSchema = z4.object({
  key: z4.string(),
  value: z4.string(),
  enabled: z4.boolean()
})

export const RequestBodySchema = z4.discriminatedUnion('type', [
  z4.object({ type: z4.literal('none') }),
  z4.object({ type: z4.literal('json'), content: z4.string() }),
  z4.object({ type: z4.literal('text'), content: z4.string() }),
  z4.object({ type: z4.literal('form-urlencoded'), fields: z4.array(KeyValueSchema) }),
  z4.object({ type: z4.literal('form-data'), fields: z4.array(KeyValueSchema) })
])

const NoneAuthSchema = z4.object({ type: z4.literal('none') })
const BearerAuthSchema = z4.object({ type: z4.literal('bearer'), token: z4.string() })
const BasicAuthSchema = z4.object({ type: z4.literal('basic'), username: z4.string(), password: z4.string() })
const ApiKeyAuthSchema = z4.object({
  type: z4.literal('apikey'),
  key: z4.string(),
  value: z4.string(),
  in: z4.enum(['header', 'query'])
})
const InheritAuthSchema = z4.object({ type: z4.literal('inherit') })

export const ProjectAuthSchema = z4.discriminatedUnion('type', [
  NoneAuthSchema,
  BearerAuthSchema,
  BasicAuthSchema,
  ApiKeyAuthSchema
])

export type ProjectAuthValue = z4.infer<typeof ProjectAuthSchema>

export const RequestAuthSchema = z4.discriminatedUnion('type', [
  InheritAuthSchema,
  NoneAuthSchema,
  BearerAuthSchema,
  BasicAuthSchema,
  ApiKeyAuthSchema
])

export type RequestAuthValue = z4.infer<typeof RequestAuthSchema>

const RequestNameSchema = z4.string({ error: 'Nama request wajib diisi' })
  .trim()
  .min(1, 'Nama request wajib diisi')

export const RequestCreateSchema = z4.object({
  name: RequestNameSchema,
  folderId: z4.string().nullish(),
  method: HttpMethodSchema.default('GET'),
  url: z4.string().default(''),
  auth: RequestAuthSchema.default({ type: 'inherit' })
})

export type RequestCreateValue = z4.infer<typeof RequestCreateSchema>

export const RequestUpdateSchema = z4.object({
  name: RequestNameSchema,
  method: HttpMethodSchema,
  url: z4.string(),
  params: z4.array(KeyValueSchema),
  headers: z4.array(KeyValueSchema),
  body: RequestBodySchema,
  auth: RequestAuthSchema,
  postScript: z4.string().max(20000, 'Post-response script maksimal 20.000 karakter'),
  updatedAt: z4.string({ error: 'updatedAt wajib diisi' }).min(1, 'updatedAt wajib diisi')
})

export type RequestUpdateValue = z4.infer<typeof RequestUpdateSchema>

export const RequestMoveSchema = z4.object({
  folderId: z4.string().nullable(),
  sortOrder: z4.number().int().min(0)
})

export type RequestMoveValue = z4.infer<typeof RequestMoveSchema>
