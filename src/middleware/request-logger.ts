import type { MiddlewareHandler } from 'hono';
import type { Logger } from '../lib/logger.js';
import type { AppEnv } from '../lib/response.js';
import { REQUEST_ID_HEADERS } from './middleware.constants.js';

/** Assign a request ID and emit sanitized request completion/failure logs. */
export function requestLogger(logger: Logger): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const incomingId = c.req.header(REQUEST_ID_HEADERS.INCOMING)?.trim();
    const requestId = incomingId && incomingId.length > 0 ? incomingId : crypto.randomUUID();

    c.set('requestId', requestId);
    c.header(REQUEST_ID_HEADERS.OUTGOING, requestId);

    const startedAt = performance.now();
    await next();
    const durationMs = Math.round((performance.now() - startedAt) * 100) / 100;
    const status = c.res.status;

    const logMeta = {
      requestId,
      method: c.req.method,
      path: c.req.path,
      status,
      durationMs,
    };

    if (status >= 500) {
      logger.error('request_failed', logMeta);
    } else if (status >= 400) {
      logger.warn('request_failed', logMeta);
    } else {
      logger.info('request_completed', logMeta);
    }
  };
}
