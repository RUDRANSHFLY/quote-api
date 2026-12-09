import type { Context, MiddlewareHandler } from 'hono';
import { DEFAULT_ERROR_MESSAGES, ERROR_CODES } from '../lib/constants.js';
import type { Logger } from '../lib/logger.js';
import { fail, getRequestId, type AppEnv } from '../lib/response.js';
import {
  CLIENT_IP_HEADERS,
  DEFAULT_RATE_LIMIT_MAX_REQUESTS,
  DEFAULT_RATE_LIMIT_WINDOW_MS,
  MAX_RATE_LIMIT_ENTRIES_BEFORE_SWEEP,
  RATE_LIMIT_HEADERS,
  UNKNOWN_CLIENT_KEY,
} from './middleware.constants.js';

export interface RateLimitOptions {
  /** Length of the fixed rate-limit window in milliseconds. Defaults to 60,000 ms. */
  windowMs?: number;
  /** Maximum number of requests allowed per client key per window. Defaults to 60. */
  maxRequests?: number;
  /** Derive a client identifier from the incoming request context. */
  keyGenerator?: (c: Context<AppEnv>) => string;
  /** Clock function returning epoch milliseconds (defaults to `Date.now`). */
  now?: () => number;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/** Extract a best-effort client identifier from standard proxy headers. */
export function defaultRateLimitKeyGenerator(c: Context<AppEnv>): string {
  const cfIp = c.req.header(CLIENT_IP_HEADERS.CF_CONNECTING_IP)?.trim();
  if (cfIp) {
    return cfIp;
  }

  const forwardedFor = c.req.header(CLIENT_IP_HEADERS.X_FORWARDED_FOR)?.split(',')[0]?.trim();
  if (forwardedFor) {
    return forwardedFor;
  }

  const realIp = c.req.header(CLIENT_IP_HEADERS.X_REAL_IP)?.trim();
  if (realIp) {
    return realIp;
  }

  return UNKNOWN_CLIENT_KEY;
}

/** Enforce fixed-window per-client request throttling with standard rate-limit headers. */
export function rateLimiter(
  logger: Logger,
  options: RateLimitOptions = {}
): MiddlewareHandler<AppEnv> {
  const windowMs =
    options.windowMs ??
    parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, DEFAULT_RATE_LIMIT_WINDOW_MS);
  const maxRequests =
    options.maxRequests ??
    parsePositiveInt(process.env.RATE_LIMIT_MAX_REQUESTS, DEFAULT_RATE_LIMIT_MAX_REQUESTS);

  if (!Number.isFinite(windowMs) || windowMs <= 0) {
    throw new Error('rateLimiter windowMs must be a positive number');
  }
  if (!Number.isFinite(maxRequests) || maxRequests <= 0) {
    throw new Error('rateLimiter maxRequests must be a positive number');
  }

  const keyGenerator = options.keyGenerator ?? defaultRateLimitKeyGenerator;
  const now = options.now ?? Date.now;
  const clients = new Map<string, RateLimitEntry>();
  let nextSweepAt = now() + windowMs;

  const pruneExpired = (currentTime: number): void => {
    for (const [key, entry] of clients.entries()) {
      if (entry.resetAt <= currentTime) {
        clients.delete(key);
      }
    }
    nextSweepAt = currentTime + windowMs;
  };

  return async (c, next) => {
    const currentTime = now();
    if (clients.size >= MAX_RATE_LIMIT_ENTRIES_BEFORE_SWEEP || currentTime >= nextSweepAt) {
      pruneExpired(currentTime);
    }

    const clientKey = keyGenerator(c);
    const existing = clients.get(clientKey);
    const entry: RateLimitEntry =
      !existing || existing.resetAt <= currentTime
        ? { count: 1, resetAt: currentTime + windowMs }
        : { count: existing.count + 1, resetAt: existing.resetAt };

    clients.set(clientKey, entry);

    const remaining = Math.max(0, maxRequests - entry.count);
    const resetEpochSeconds = Math.ceil(entry.resetAt / 1000);

    c.header(RATE_LIMIT_HEADERS.LIMIT, String(maxRequests));
    c.header(RATE_LIMIT_HEADERS.REMAINING, String(remaining));
    c.header(RATE_LIMIT_HEADERS.RESET, String(resetEpochSeconds));

    if (entry.count > maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - currentTime) / 1000));
      c.header(RATE_LIMIT_HEADERS.RETRY_AFTER, String(retryAfterSeconds));

      logger.warn('rate_limit_exceeded', {
        requestId: getRequestId(c),
        method: c.req.method,
        path: c.req.path,
        limit: maxRequests,
        windowMs,
        retryAfterSeconds,
      });

      return fail(
        c,
        429,
        ERROR_CODES.RATE_LIMIT_EXCEEDED,
        DEFAULT_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED
      );
    }

    await next();
  };
}
