import { swaggerUI } from '@hono/swagger-ui';
import { createRoute, OpenAPIHono, z } from '@hono/zod-openapi';
import { HTTPException } from 'hono/http-exception';
import { db as defaultDb, type DbClient } from './db/database.js';
import { AppError } from './lib/errors.js';
import { logger as defaultLogger, type Logger } from './lib/logger.js';
import {
  createSuccessSchema,
  fail,
  getRequestId,
  type AppEnv,
} from './lib/response.js';
import { rateLimiter, type RateLimitOptions } from './middleware/rate-limiter.js';
import { requestLogger } from './middleware/request-logger.js';
import { QuoteController } from './quotes/quote.controller.js';
import { QuoteRepository } from './quotes/quote.repository.js';
import { registerQuoteRoutes } from './quotes/quote.routes.js';
import { QuoteService } from './quotes/quote.service.js';

export interface CreateAppOptions {
  db?: DbClient;
  logger?: Logger;
  rateLimit?: RateLimitOptions | false;
}

const HealthStatusSchema = z
  .object({
    status: z.literal('ok'),
  })
  .openapi('HealthStatus');

const HealthResponseSchema = createSuccessSchema(HealthStatusSchema, 'HealthResponse');

const healthRoute = createRoute({
  method: 'get',
  path: '/health',
  tags: ['System'],
  summary: 'Health check',
  responses: {
    200: {
      description: 'Service is healthy',
      content: { 'application/json': { schema: HealthResponseSchema } },
    },
  },
});

/** Create the configured Hono OpenAPI application with injectable DB and logger. */
export function createApp(options: CreateAppOptions = {}): OpenAPIHono<AppEnv> {
  const db = options.db ?? defaultDb;
  const logger = options.logger ?? defaultLogger;

  const app = new OpenAPIHono<AppEnv>({
    defaultHook: (result, c) => {
      if (!result.success) {
        const issues = result.error.issues.map((issue) => ({
          ...(issue.path.length > 0 ? { field: issue.path.map(String).join('.') } : {}),
          code: issue.code,
          message: issue.message,
        }));

        logger.warn('validation_failed', {
          requestId: getRequestId(c),
          method: c.req.method,
          path: c.req.path,
          target: result.target,
          issueCount: issues.length,
          issues,
        });

        return fail(c, 400, 'VALIDATION_ERROR', 'Request validation failed', issues);
      }
    },
  });

  app.use('*', requestLogger(logger));

  if (options.rateLimit !== false) {
    app.use('/api/v1/*', rateLimiter(logger, options.rateLimit));
  }

  app.openapi(healthRoute, (c) => {
    return c.json(
      {
        success: true as const,
        data: { status: 'ok' as const },
        requestId: getRequestId(c),
      },
      200
    );
  });

  const quoteRepository = new QuoteRepository(db);
  const quoteService = new QuoteService(quoteRepository, logger);
  const quoteController = new QuoteController(quoteService);

  const apiV1 = new OpenAPIHono<AppEnv>();
  registerQuoteRoutes(apiV1, quoteController);
  app.route('/api/v1', apiV1);

  app.doc31('/openapi.json', {
    openapi: '3.1.0',
    info: {
      title: 'Repair Shop Quote Request API',
      version: '1.0.0',
      description:
        'Quote request API with Zod validation, duplicate submission protection, contact redaction, and Swagger UI.',
    },
  });

  app.get(
    '/docs',
    swaggerUI({
      url: '/openapi.json',
      title: 'Quote Request API Docs',
      docExpansion: 'list',
      deepLinking: true,
      displayRequestDuration: true,
      filter: true,
      tryItOutEnabled: true,
      requestSnippetsEnabled: true,
    })
  );

  app.notFound((c) => {
    logger.warn('route_not_found', {
      requestId: getRequestId(c),
      method: c.req.method,
      path: c.req.path,
    });
    return fail(c, 404, 'ROUTE_NOT_FOUND', `Route ${c.req.method} ${c.req.path} not found`);
  });

  app.onError((err, c) => {
    const requestId = getRequestId(c);

    if (err instanceof AppError) {
      logger.warn('application_error', {
        requestId,
        method: c.req.method,
        path: c.req.path,
        status: err.statusCode,
        code: err.code,
      });
      return fail(c, err.statusCode, err.code, err.message, err.details);
    }

    if (err instanceof HTTPException) {
      const code = err.status === 400 ? 'BAD_REQUEST' : 'HTTP_ERROR';
      logger.warn('http_exception', {
        requestId,
        method: c.req.method,
        path: c.req.path,
        status: err.status,
        code,
        message: err.message,
      });
      return fail(c, err.status, code, err.message);
    }

    logger.error('unhandled_error', {
      requestId,
      method: c.req.method,
      path: c.req.path,
      errorName: err.name,
      message: err.message,
    });

    return fail(c, 500, 'INTERNAL_SERVER_ERROR', 'An unexpected error occurred');
  });

  return app;
}
