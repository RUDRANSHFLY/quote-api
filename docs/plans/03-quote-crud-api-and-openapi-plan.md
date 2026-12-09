# Plan 03: Layered Quote CRUD API, OpenAPI Docs, Privacy Logging, and Tests

**Status:** Completed (`66ff16e`, `7d554a0`, `dfec4c8`, `a9e4b48`)

## Objectives

1. Build shared core infrastructure for injectable SQLite connections, structured errors, standardized API envelopes, request correlation IDs, and PII-safe logging.
2. Implement a layered Quote Request CRUD API (`routes` -> `openapi` -> `controller` -> `service` -> `repository` -> `dto`).
3. Protect against duplicate submissions via both client `Idempotency-Key` headers and deterministic payload hashing.
4. Keep customer `contact` details out of all HTTP responses and structured logs.
5. Serve OpenAPI 3.1 JSON (`/openapi.json`), Swagger UI (`/docs`), and health check (`/health`), backed by isolated integration tests.

## Execution Plan

- [x] **Install OpenAPI & validation dependencies (`66ff16e`)**
  - Add `zod`, `@hono/zod-openapi`, and `@hono/swagger-ui` to `package.json`.

- [x] **Core infrastructure (`7d554a0`)**
  - `src/db/database.ts`: Refactor to `createDatabase(source)` factory exporting `DbClient` and default `db` so tests can inject `:memory:` SQLite.
  - `src/lib/errors.ts`: Add `AppError`, `ValidationError` (400), `NotFoundError` (404), and `ConflictError` (409 `DUPLICATE_SUBMISSION` | `IDEMPOTENCY_CONFLICT`).
  - `src/lib/logger.ts`: Implement structured JSON `Logger` with `sanitizeForLog` to redact sensitive keys (`contact`, `email`, `phone`, `authorization`, `cookie`, `token`, `password`, `secret`) and embedded email addresses.
  - `src/lib/response.ts`: Define `AppEnv`, `PaginationMetaSchema`, `ValidationIssueSchema`, `ErrorResponseSchema`, `createSuccessSchema`, `createPaginatedSuccessSchema`, `getRequestId`, `buildErrorPayload`, and `fail`.
  - `src/middleware/request-logger.ts`: Assign/propagate `X-Request-Id` and log request completion/failure with duration.

- [x] **Layered Quote CRUD module (`dfec4c8`)**
  - `src/quotes/quote.dto.ts`: Define `CreateQuoteBodySchema`, `UpdateQuoteBodySchema` (requiring at least one field), `QuoteParamsSchema`, `ListQuotesQuerySchema` (`limit` 1–100 default 20, `offset` >= 0 default 0), `CreateQuoteHeadersSchema`, `PublicQuoteSchema` (omits `contact`, `idempotencyKey`, `deletedAt`), `DeleteQuoteResultSchema`, and response wrapper schemas.
  - `src/quotes/quote.repository.ts`: Implement `QuoteRepository` with Drizzle queries (`create`, `findActiveById`, `findByIdempotencyKey`, `findAllActive`, `updateActiveById`, `softDeleteById`).
  - `src/quotes/quote.service.ts`: Implement `QuoteService` handling idempotent replay (200) vs. conflict (409), SHA-256 content-hash deduplication when no `Idempotency-Key` header is supplied, unique-constraint race fallback, active CRUD, and contact-safe log events.
  - `src/quotes/quote.controller.ts`: Implement `QuoteController` handlers (`create`, `list`, `getById`, `update`, `remove`).
  - `src/quotes/quote.openapi.ts` & `src/quotes/quote.routes.ts`: Define OpenAPI routes and `registerQuoteRoutes` helper.
  - `src/app.ts` & `src/index.ts`: Implement `createApp({ db, logger })` with global validation `defaultHook`, `/health`, `/openapi.json` (`doc31`), `/docs` (`swaggerUI`), `notFound`, and `onError` handlers.

- [x] **Isolated integration test suite (`a9e4b48`)**
  - Add `tests/quotes.test.ts` using `:memory:` SQLite initialized with `drizzle/20261208125708_lame_lady_vermin/migration.sql` and an in-memory `Logger` sink.
  - Cover quote creation/fetching and contact redaction, input validation and malformed JSON handling, duplicate/idempotency protection, paginated list / patch / soft delete, and `/health`, `/openapi.json`, `/docs`, and sanitized 500 error handling.
