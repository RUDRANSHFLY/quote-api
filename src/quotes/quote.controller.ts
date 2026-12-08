import type { RouteHandler } from '@hono/zod-openapi';
import { getRequestId, type AppEnv } from '../lib/response.js';
import type {
  createQuoteRoute,
  deleteQuoteRoute,
  getQuoteRoute,
  listQuotesRoute,
  updateQuoteRoute,
} from './quote.openapi.js';
import type { QuoteService } from './quote.service.js';

/** HTTP controller handling validated quote endpoints and response formatting. */
export class QuoteController {
  constructor(private readonly service: QuoteService) {}

  create: RouteHandler<typeof createQuoteRoute, AppEnv> = (c) => {
    const body = c.req.valid('json');
    const headers = c.req.valid('header');
    const { quote, replayed } = this.service.createQuote(body, headers['idempotency-key']);

    return c.json(
      {
        success: true as const,
        data: quote,
        requestId: getRequestId(c),
      },
      replayed ? 200 : 201
    );
  };

  list: RouteHandler<typeof listQuotesRoute, AppEnv> = (c) => {
    const query = c.req.valid('query');
    const result = this.service.listQuotes(query);

    return c.json(
      {
        success: true as const,
        data: result.items,
        meta: {
          total: result.total,
          limit: result.limit,
          offset: result.offset,
        },
        requestId: getRequestId(c),
      },
      200
    );
  };

  getById: RouteHandler<typeof getQuoteRoute, AppEnv> = (c) => {
    const { id } = c.req.valid('param');
    const quote = this.service.getQuoteById(id);

    return c.json(
      {
        success: true as const,
        data: quote,
        requestId: getRequestId(c),
      },
      200
    );
  };

  update: RouteHandler<typeof updateQuoteRoute, AppEnv> = (c) => {
    const { id } = c.req.valid('param');
    const body = c.req.valid('json');
    const quote = this.service.updateQuote(id, body);

    return c.json(
      {
        success: true as const,
        data: quote,
        requestId: getRequestId(c),
      },
      200
    );
  };

  remove: RouteHandler<typeof deleteQuoteRoute, AppEnv> = (c) => {
    const { id } = c.req.valid('param');
    const deleted = this.service.deleteQuote(id);

    return c.json(
      {
        success: true as const,
        data: deleted,
        requestId: getRequestId(c),
      },
      200
    );
  };
}
