import type { PaginationMeta } from "@/schemas/pagination.schema"

interface IViewResponseBody<T> {
  message: string,
  data?: T,
  pagination?: PaginationMeta
}

interface ISendSuccessParams<T> {
  message?: string,
  data?: T,
  pagination?: PaginationMeta
}

export function sendSuccess<T>(
  params: ISendSuccessParams<T> = {}
): IViewResponseBody<T> {
  const { message = 'Success', pagination } = params
  return {
    message,
    ...('data' in params ? { data: params.data } : {}),
    ...(pagination ? { pagination } : {})
  }
}

export function sendError<T>(message = 'Failed'): IViewResponseBody<T> {
  return {
    message
  }
}
