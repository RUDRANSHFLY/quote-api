import { z } from '@hono/zod-openapi';
import {
  createPaginatedSuccessSchema,
  createSuccessSchema,
} from '../lib/response.js';
import {
  QUOTE_FIELD_LIMITS,
  QUOTE_MESSAGES,
  QUOTE_PAGINATION,
} from './quote.constants.js';

export const CreateQuoteBodySchema = z
  .object({
    item: z
      .string()
      .trim()
      .min(QUOTE_FIELD_LIMITS.ITEM_MIN)
      .max(QUOTE_FIELD_LIMITS.ITEM_MAX)
      .openapi({
        description: 'Device or item needing repair',
        example: 'MacBook Pro 14-inch (2023)',
      }),
    symptom: z
      .string()
      .trim()
      .min(QUOTE_FIELD_LIMITS.SYMPTOM_MIN)
      .max(QUOTE_FIELD_LIMITS.SYMPTOM_MAX)
      .openapi({
        description: 'Observed issue or symptom description',
        example: 'Display flickers intermittently when opening past 90 degrees.',
      }),
    contact: z
      .string()
      .trim()
      .min(QUOTE_FIELD_LIMITS.CONTACT_MIN)
      .max(QUOTE_FIELD_LIMITS.CONTACT_MAX)
      .openapi({
        description: 'Customer email or phone number (never returned or logged)',
        example: 'customer@example.com',
      }),
  })
  .openapi('CreateQuoteBody');

export const UpdateQuoteBodySchema = z
  .object({
    item: z
      .string()
      .trim()
      .min(QUOTE_FIELD_LIMITS.ITEM_MIN)
      .max(QUOTE_FIELD_LIMITS.ITEM_MAX)
      .optional()
      .openapi({
        example: 'MacBook Pro 14-inch (M3)',
      }),
    symptom: z
      .string()
      .trim()
      .min(QUOTE_FIELD_LIMITS.SYMPTOM_MIN)
      .max(QUOTE_FIELD_LIMITS.SYMPTOM_MAX)
      .optional()
      .openapi({
        example: 'Display backlight cuts out completely above 90 degrees.',
      }),
    contact: z
      .string()
      .trim()
      .min(QUOTE_FIELD_LIMITS.CONTACT_MIN)
      .max(QUOTE_FIELD_LIMITS.CONTACT_MAX)
      .optional()
      .openapi({
        example: '+1-555-0199',
      }),
  })
  .refine(
    (data) =>
      data.item !== undefined || data.symptom !== undefined || data.contact !== undefined,
    {
      message: QUOTE_MESSAGES.UPDATE_REQUIRES_FIELD,
    }
  )
  .openapi('UpdateQuoteBody');

export const QuoteParamsSchema = z
  .object({
    id: z.uuid().openapi({
      param: { name: 'id', in: 'path' },
      description: 'Quote UUID',
      example: 'd6ce0b86-3936-48a5-87ad-da0d70760ffa',
    }),
  })
  .openapi('QuoteParams');

export const ListQuotesQuerySchema = z
  .object({
    limit: z.coerce
      .number()
      .int()
      .min(QUOTE_PAGINATION.LIMIT_MIN)
      .max(QUOTE_PAGINATION.LIMIT_MAX)
      .default(QUOTE_PAGINATION.DEFAULT_LIMIT)
      .openapi({
        param: { name: 'limit', in: 'query' },
        description: `Maximum number of quotes to return (${QUOTE_PAGINATION.LIMIT_MIN}-${QUOTE_PAGINATION.LIMIT_MAX})`,
        example: QUOTE_PAGINATION.DEFAULT_LIMIT,
      }),
    offset: z.coerce
      .number()
      .int()
      .min(QUOTE_PAGINATION.OFFSET_MIN)
      .default(QUOTE_PAGINATION.DEFAULT_OFFSET)
      .openapi({
        param: { name: 'offset', in: 'query' },
        description: 'Pagination offset',
        example: QUOTE_PAGINATION.DEFAULT_OFFSET,
      }),
  })
  .openapi('ListQuotesQuery');

export const CreateQuoteHeadersSchema = z.object({
  'idempotency-key': z
    .string()
    .trim()
    .min(QUOTE_FIELD_LIMITS.IDEMPOTENCY_KEY_MIN)
    .max(QUOTE_FIELD_LIMITS.IDEMPOTENCY_KEY_MAX)
    .optional()
    .openapi({
      param: { name: 'idempotency-key', in: 'header' },
      description: 'Optional client-supplied idempotency key to prevent duplicate submissions',
      example: 'quote-req-2026-12-08-001',
    }),
});

export const PublicQuoteSchema = z
  .object({
    id: z.uuid().openapi({ example: 'd6ce0b86-3936-48a5-87ad-da0d70760ffa' }),
    item: z.string().openapi({ example: 'MacBook Pro 14-inch (2023)' }),
    symptom: z.string().openapi({
      example: 'Display flickers intermittently when opening past 90 degrees.',
    }),
    createdAt: z.string().openapi({ example: '2026-12-08T13:30:00.000Z' }),
    updatedAt: z.string().openapi({ example: '2026-12-08T13:30:00.000Z' }),
  })
  .openapi('PublicQuote');

export const DeleteQuoteResultSchema = z
  .object({
    id: z.uuid(),
    deleted: z.literal(true),
    deletedAt: z.string(),
  })
  .openapi('DeleteQuoteResult');

export const QuoteResponseSchema = createSuccessSchema(PublicQuoteSchema, 'QuoteResponse');
export const QuoteListResponseSchema = createPaginatedSuccessSchema(
  PublicQuoteSchema,
  'QuoteListResponse'
);
export const DeleteQuoteResponseSchema = createSuccessSchema(
  DeleteQuoteResultSchema,
  'DeleteQuoteResponse'
);
