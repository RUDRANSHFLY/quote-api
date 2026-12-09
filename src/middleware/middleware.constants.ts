export const DEFAULT_RATE_LIMIT_WINDOW_MS = 60_000;
export const DEFAULT_RATE_LIMIT_MAX_REQUESTS = 60;
export const MAX_RATE_LIMIT_ENTRIES_BEFORE_SWEEP = 1000;

export const RATE_LIMIT_HEADERS = {
  LIMIT: 'X-RateLimit-Limit',
  REMAINING: 'X-RateLimit-Remaining',
  RESET: 'X-RateLimit-Reset',
  RETRY_AFTER: 'Retry-After',
} as const;

export const CLIENT_IP_HEADERS = {
  CF_CONNECTING_IP: 'cf-connecting-ip',
  X_FORWARDED_FOR: 'x-forwarded-for',
  X_REAL_IP: 'x-real-ip',
} as const;

export const UNKNOWN_CLIENT_KEY = 'unknown';

export const REQUEST_ID_HEADERS = {
  INCOMING: 'x-request-id',
  OUTGOING: 'X-Request-Id',
} as const;
