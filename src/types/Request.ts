import type { Models } from "@/prisma/contract"

export const EnumHttpMethod = {
  GET: 'GET',
  POST: 'POST',
  PUT: 'PUT',
  PATCH: 'PATCH',
  DELETE: 'DELETE',
  HEAD: 'HEAD',
  OPTIONS: 'OPTIONS'
} as const satisfies Record<
  Models.public_ApiRequest['method'],
  Models.public_ApiRequest['method']
>

export type HttpMethod = (typeof EnumHttpMethod)[keyof typeof EnumHttpMethod]
