import { createRoute } from '@hono/zod-openapi';
import { ErrorResponseSchema } from '../lib/response.js';
import {
  CreateQuoteBodySchema,
  CreateQuoteHeadersSchema,
  DeleteQuoteResponseSchema,
  ListQuotesQuerySchema,
  QuoteListResponseSchema,
  QuoteParamsSchema,
  QuoteResponseSchema,
  UpdateQuoteBodySchema,
} from './quote.dto.js';

const errorResponses = {
  400: {
    description: 'Validation error',
    content: { 'application/json': { schema: ErrorResponseSchema } },
  },
  429: {
    description: 'Too many requests (rate limit exceeded)',
    content: { 'application/json': { schema: ErrorResponseSchema } },
  },
  500: {
    description: 'Internal server error',
    content: { 'application/json': { schema: ErrorResponseSchema } },
  },
} as const;

export const createQuoteRoute = createRoute({
  method: 'post',
  path: '/quotes',
  tags: ['Quotes'],
  summary: 'Submit a repair quote request',
  description:
    'Creates a new quote request while protecting against duplicate submissions and omitting contact details from responses and logs.',
  request: {
    headers: CreateQuoteHeadersSchema,
    body: {
      required: true,
      content: {
        'application/json': {
          schema: CreateQuoteBodySchema,
        },
      },
    },
  },
  responses: {
    201: {
      description: 'Quote request created',
      content: { 'application/json': { schema: QuoteResponseSchema } },
    },
    200: {
      description: 'Idempotent replay of an existing quote request',
      content: { 'application/json': { schema: QuoteResponseSchema } },
    },
    409: {
      description: 'Duplicate submission or idempotency conflict',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
    ...errorResponses,
  },
});

export const listQuotesRoute = createRoute({
  method: 'get',
  path: '/quotes',
  tags: ['Quotes'],
  summary: 'List active quote requests',
  request: {
    query: ListQuotesQuerySchema,
  },
  responses: {
    200: {
      description: 'Paginated list of active quote requests (contact omitted)',
      content: { 'application/json': { schema: QuoteListResponseSchema } },
    },
    ...errorResponses,
  },
});

export const getQuoteRoute = createRoute({
  method: 'get',
  path: '/quotes/{id}',
  tags: ['Quotes'],
  summary: 'Get a quote request by ID',
  request: {
    params: QuoteParamsSchema,
  },
  responses: {
    200: {
      description: 'Quote request found (contact omitted)',
      content: { 'application/json': { schema: QuoteResponseSchema } },
    },
    404: {
      description: 'Quote request not found',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
    ...errorResponses,
  },
});

export const updateQuoteRoute = createRoute({
  method: 'patch',
  path: '/quotes/{id}',
  tags: ['Quotes'],
  summary: 'Update a quote request',
  request: {
    params: QuoteParamsSchema,
    body: {
      required: true,
      content: {
        'application/json': {
          schema: UpdateQuoteBodySchema,
        },
      },
    },
  },
  responses: {
    200: {
      description: 'Quote request updated (contact omitted)',
      content: { 'application/json': { schema: QuoteResponseSchema } },
    },
    404: {
      description: 'Quote request not found',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
    ...errorResponses,
  },
});

export const deleteQuoteRoute = createRoute({
  method: 'delete',
  path: '/quotes/{id}',
  tags: ['Quotes'],
  summary: 'Soft-delete a quote request',
  request: {
    params: QuoteParamsSchema,
  },
  responses: {
    200: {
      description: 'Quote request soft-deleted',
      content: { 'application/json': { schema: DeleteQuoteResponseSchema } },
    },
    404: {
      description: 'Quote request not found',
      content: { 'application/json': { schema: ErrorResponseSchema } },
    },
    ...errorResponses,
  },
});
