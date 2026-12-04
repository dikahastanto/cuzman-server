import type {
  Context,
  Env,
  Input,
  MiddlewareHandler,
  TypedResponse,
  ValidationTargets
} from "hono"
import { HTTPException } from "hono/http-exception"
import { validator } from "hono/validator"
import { StatusCodes } from "http-status-codes"
import type { z, ZodError, ZodType } from "zod/v4"

export type ValidationHookResult<T extends ZodType> =
  | { success: true, data: z.output<T> }
  | { success: false, error: ZodError<z.output<T>>, data: unknown }

export type ValidationHook<
  T extends ZodType,
  E extends Env,
  P extends string,
  O = {}
> = (
  result: ValidationHookResult<T>,
  c: Context<E, P>
) =>
    | Response
    | TypedResponse<O>
    | void
    | Promise<Response | TypedResponse<O> | void>

type HasUndefined<T> = undefined extends T ? true : false

type TargetInput<
  Target extends keyof ValidationTargets,
  In
> = {
    [K in Target]: K extends 'json'
    ? In
    : HasUndefined<keyof ValidationTargets[K]> extends true
    ? { [K2 in keyof In]?: ValidationTargets[K][K2] }
    : { [K2 in keyof In]: ValidationTargets[K][K2] }
  }

type ValidatorInput<
  Target extends keyof ValidationTargets,
  In,
  Out
> = {
  in: HasUndefined<In> extends true
  ? Partial<TargetInput<Target, In>>
  : TargetInput<Target, In>
  out: { [K in Target]: Out }
}

const formatIssue = (error: ZodError): string => {
  const issue = error.issues[0]
  if (!issue) return 'Invalid input'

  const path = issue.path.map(String).join('.')
  return path ? `${issue.message} on "${path}"` : issue.message
}

export const customValidator = <
  T extends ZodType,
  Target extends keyof ValidationTargets,
  E extends Env = Env,
  P extends string = string,
  V extends Input = ValidatorInput<Target, z.input<T>, z.output<T>>
>(
  target: Target,
  schema: T,
  hook?: ValidationHook<T, E, P>
): MiddlewareHandler<E, P, V> => {
  const validate = async (
    value: unknown,
    c: Context<E, P>
  ): Promise<Response | z.output<T>> => {
    const result = await schema.safeParseAsync(value)

    if (hook) {
      const hookResult = await hook(
        result.success
          ? { success: true, data: result.data }
          : { success: false, error: result.error, data: value },
        c
      )
      if (hookResult instanceof Response) return hookResult
    }

    if (!result.success) {
      throw new HTTPException(StatusCodes.BAD_REQUEST, {
        message: formatIssue(result.error),
        cause: result.error
      })
    }

    return result.data
  }

  return validator(target, validate as never) as unknown as MiddlewareHandler<
    E,
    P,
    V
  >
}
