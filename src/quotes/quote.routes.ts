import { OpenAPIHono } from '@hono/zod-openapi';
import type { AppEnv } from '../lib/response.js';
import type { QuoteController } from './quote.controller.js';
import {
  createQuoteRoute,
  deleteQuoteRoute,
  getQuoteRoute,
  listQuotesRoute,
  updateQuoteRoute,
} from './quote.openapi.js';

/** Register OpenAPI quote routes onto an OpenAPIHono sub-router. */
export function registerQuoteRoutes(
  app: OpenAPIHono<AppEnv>,
  controller: QuoteController
): void {
  app.openapi(createQuoteRoute, controller.create);
  app.openapi(listQuotesRoute, controller.list);
  app.openapi(getQuoteRoute, controller.getById);
  app.openapi(updateQuoteRoute, controller.update);
  app.openapi(deleteQuoteRoute, controller.remove);
}
