# Plan 05: Request Throttling Middleware

**Status:** Completed

## Objectives

1. Protect `/api/v1/*` quote API endpoints against excessive requests via per-client fixed-window request throttling.
2. Expose standard `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, and `Retry-After` response headers.
3. Return the standard `429 RATE_LIMIT_EXCEEDED` error envelope and emit PII-safe warning logs when limits are exceeded.
4. Keep `/health`, `/openapi.json`, and `/docs` unthrottled and document HTTP `429` in the OpenAPI 3.1 spec.

## Execution Plan

- [x] **Add rate-limit error class**
  - Add `TooManyRequestsError` (429, `RATE_LIMIT_EXCEEDED`) in `src/lib/errors.ts`.

- [x] **Implement fixed-window throttling middleware**
  - Add `src/middleware/rate-limiter.ts` exporting `rateLimiter(logger, options)` and `defaultRateLimitKeyGenerator`.
  - Support programmatic `RateLimitOptions` (`windowMs`, `maxRequests`, `keyGenerator`, `now`) and `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX_REQUESTS` environment variables (defaulting to 60 requests per 60,000 ms).
  - Prune expired client entries lazily without background timers.

- [x] **Wire throttling into app and OpenAPI spec**
  - Mount `rateLimiter` on `/api/v1/*` in `src/app.ts` with configurable `CreateAppOptions['rateLimit']`.
  - Add `429` error response documentation to `src/quotes/quote.openapi.ts` and defaults to `.env.example`.

- [x] **Add integration tests and verify build**
  - Extend `tests/quotes.test.ts` to verify rate-limit headers, `429` enforcement, per-client bucket isolation, window reset behavior, unthrottled `/health`, contact redaction in logs, and `429` OpenAPI coverage.
  - Verify `bun test` (6 passed, 0 failed, 94 `expect()` calls), `bunx tsc --noEmit`, and `bun run build`.
