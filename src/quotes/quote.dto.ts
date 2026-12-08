import { z } from '@hono/zod-openapi';
import type { quotes } from '../db/schema.js';
import {
  createPaginatedSuccessSchema,
  createSuccessSchema,
} from '../lib/response.js';

export type QuoteRow = typeof quotes.$inferSelect;

export const CreateQuoteBodySchema = z
  .object({
    item: z.string().trim().min(1).max(255).openapi({
      description: 'Device or item needing repair',
      example: 'MacBook Pro 14-inch (2023)',
    }),
    symptom: z.string().trim().min(1).max(1000).openapi({
      description: 'Observed issue or symptom description',
      example: 'Display flickers intermittently when opening past 90 degrees.',
    }),
    contact: z.string().trim().min(5).max(255).openapi({
      description: 'Customer email or phone number (never returned or logged)',
      example: 'customer@example.com',
    }),
  })
  .openapi('CreateQuoteBody');

export const UpdateQuoteBodySchema = z
  .object({
    item: z.string().trim().min(1).max(255).optional().openapi({
      example: 'MacBook Pro 14-inch (M3)',
    }),
    symptom: z.string().trim().min(1).max(1000).optional().openapi({
      example: 'Display backlight cuts out completely above 90 degrees.',
    }),
    contact: z.string().trim().min(5).max(255).optional().openapi({
      example: '+1-555-0199',
    }),
  })
  .refine(
    (data) =>
      data.item !== undefined || data.symptom !== undefined || data.contact !== undefined,
    {
      message: 'At least one field (item, symptom, or contact) must be provided',
    }
  )
  .openapi('UpdateQuoteBody');

export const QuoteParamsSchema = z
  .object({
    id: z
      .string()
      .uuid()
      .openapi({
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
      .min(1)
      .max(100)
      .default(20)
      .openapi({
        param: { name: 'limit', in: 'query' },
        description: 'Maximum number of quotes to return (1-100)',
        example: 20,
      }),
    offset: z.coerce
      .number()
      .int()
      .min(0)
      .default(0)
      .openapi({
        param: { name: 'offset', in: 'query' },
        description: 'Pagination offset',
        example: 0,
      }),
  })
  .openapi('ListQuotesQuery');

export const CreateQuoteHeadersSchema = z.object({
  'idempotency-key': z
    .string()
    .trim()
    .min(1)
    .max(128)
    .optional()
    .openapi({
      param: { name: 'idempotency-key', in: 'header' },
      description: 'Optional client-supplied idempotency key to prevent duplicate submissions',
      example: 'quote-req-2026-12-08-001',
    }),
});

export const PublicQuoteSchema = z
  .object({
    id: z.string().uuid().openapi({ example: 'd6ce0b86-3936-48a5-87ad-da0d70760ffa' }),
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
    id: z.string().uuid(),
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

export type CreateQuoteDto = z.infer<typeof CreateQuoteBodySchema>;
export type UpdateQuoteDto = z.infer<typeof UpdateQuoteBodySchema>;
export type ListQuotesQueryDto = z.infer<typeof ListQuotesQuerySchema>;
export type PublicQuote = z.infer<typeof PublicQuoteSchema>;
export type DeleteQuoteResult = z.infer<typeof DeleteQuoteResultSchema>;

/** Map a database row to a public quote DTO, excluding `contact` and internal fields. */
export function toPublicQuote(row: QuoteRow): PublicQuote {
  return {
    id: row.id,
    item: row.item,
    symptom: row.symptom,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
