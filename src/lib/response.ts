import { z } from '@hono/zod-openapi';
import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export type AppEnv = {
  Variables: {
    requestId: string;
  };
};

export const PaginationMetaSchema = z
  .object({
    total: z.number().int().nonnegative(),
    limit: z.number().int().positive(),
    offset: z.number().int().nonnegative(),
  })
  .openapi('PaginationMeta');

export const ValidationIssueSchema = z
  .object({
    field: z.string().optional(),
    code: z.string(),
    message: z.string(),
  })
  .openapi('ValidationIssue');

export const ErrorResponseSchema = z
  .object({
    success: z.literal(false),
    error: z.object({
      code: z.string(),
      message: z.string(),
      details: z.array(ValidationIssueSchema).optional(),
    }),
    requestId: z.string(),
  })
  .openapi('ErrorResponse');

/** Build an OpenAPI success response schema wrapping `dataSchema`. */
export function createSuccessSchema<T extends z.ZodTypeAny>(dataSchema: T, name: string) {
  return z
    .object({
      success: z.literal(true),
      data: dataSchema,
      requestId: z.string(),
    })
    .openapi(name);
}

/** Build an OpenAPI paginated success response schema wrapping `itemSchema`. */
export function createPaginatedSuccessSchema<T extends z.ZodTypeAny>(itemSchema: T, name: string) {
  return z
    .object({
      success: z.literal(true),
      data: z.array(itemSchema),
      meta: PaginationMetaSchema,
      requestId: z.string(),
    })
    .openapi(name);
}

/** Resolve the request ID attached by middleware or generate a fallback UUID. */
export function getRequestId(c: Context<AppEnv>): string {
  return c.get('requestId') ?? crypto.randomUUID();
}

export type ErrorPayload = z.infer<typeof ErrorResponseSchema>;

export function buildErrorPayload(
  requestId: string,
  code: string,
  message: string,
  details?: Array<z.infer<typeof ValidationIssueSchema>>
): ErrorPayload {
  return {
    success: false,
    error: {
      code,
      message,
      ...(details && details.length > 0 ? { details } : {}),
    },
    requestId,
  };
}

export function fail(
  c: Context<AppEnv>,
  statusCode: ContentfulStatusCode,
  code: string,
  message: string,
  details?: Array<z.infer<typeof ValidationIssueSchema>>
) {
  return c.json(buildErrorPayload(getRequestId(c), code, message, details), statusCode);
}
