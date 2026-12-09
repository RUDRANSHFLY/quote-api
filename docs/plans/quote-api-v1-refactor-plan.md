# Quote API `/api/v1` Base Path, Zod UUID Fix, and Module Refactor Plan

**Status:** Completed (`f5b93c4`)
**Date:** 2026-12-09

## Objectives

1. Fix Zod v4 `.uuid()` deprecation warnings in `QuoteParamsSchema` and sibling quote schemas.
2. Serve quote endpoints under the `/api/v1` base API URL.
3. Extract all quote-domain TypeScript types into `src/quotes/quote.types.ts`, removing type definitions from `src/quotes/quote.repository.ts` and `src/quotes/quote.dto.ts`.
4. Extract pure quote helper/utility functions into `src/quotes/quote.utils.ts`.
5. Update integration tests and verify runtime behavior, TypeScript type-checking, and production build.

## Execution Plan

- [x] **Create quote types and utils files**
  - Add `src/quotes/quote.types.ts` with:
    - Database & DTO inferred types: `QuoteRow`, `CreateQuoteDto`, `UpdateQuoteDto`, `ListQuotesQueryDto`, `PublicQuote`, `DeleteQuoteResult`
    - Repository types: `CreateQuoteRecordInput`, `UpdateQuoteRecordInput`, `QuotePaginationParams`, `PaginatedQuoteRows`
    - Service result types: `CreateQuoteResult`, `ListQuotesResult`
  - Add `src/quotes/quote.utils.ts` with:
    - `toPublicQuote(row: QuoteRow): PublicQuote`
    - `computePayloadHash(dto: CreateQuoteDto): string`
    - `isSamePayload(existing: QuoteRow, dto: CreateQuoteDto): boolean`
    - `isUniqueConstraintError(err: unknown): boolean`

- [x] **Fix `.uuid()` deprecation and update DTOs**
  - Update `src/quotes/quote.dto.ts`: replace deprecated `z.string().uuid()` (`@deprecated Use z.uuid() instead` in Zod v4) with `z.uuid()` in:
    - `QuoteParamsSchema`
    - `PublicQuoteSchema`
    - `DeleteQuoteResultSchema`
  - Remove `QuoteRow`, inferred DTO types, and `toPublicQuote` from `src/quotes/quote.dto.ts` so it focuses on Zod/OpenAPI schema definitions.

- [x] **Refactor repository and service imports**
  - Remove `CreateQuoteRecordInput` and `UpdateQuoteRecordInput` from `src/quotes/quote.repository.ts` and import `CreateQuoteRecordInput`, `PaginatedQuoteRows`, `QuotePaginationParams`, `QuoteRow`, and `UpdateQuoteRecordInput` from `./quote.types.js`.
  - Remove `computePayloadHash`, `isSamePayload`, and `isUniqueConstraintError` from `src/quotes/quote.service.ts` and import types from `./quote.types.js` and utilities from `./quote.utils.js`.

- [x] **Mount routes under `/api/v1` base path**
  - Update `src/app.ts` to create an `OpenAPIHono<AppEnv>` sub-router (`apiV1`), register quote routes onto it with `registerQuoteRoutes(apiV1, quoteController)`, and mount it via `app.route('/api/v1', apiV1)`.
  - Preserves parent `defaultHook` validation error handling, request logging middleware, OpenAPI 3.1 route generation (`/api/v1/quotes`, `/api/v1/quotes/{id}`), and root `/health`, `/openapi.json`, and `/docs` endpoints.

- [x] **Update tests and verify build**
  - Update `tests/quotes.test.ts` to request `/api/v1/quotes` and `/api/v1/quotes/${id}` and assert `spec.paths['/api/v1/quotes']` and `spec.paths['/api/v1/quotes/{id}']` in `/openapi.json`.

## Verification Results

- `bun test`: 5 passed, 0 failed (72 `expect()` assertions).
- `bunx tsc --noEmit`: passed with exit code 0.
- `bun run build` (`tsc -p tsconfig.build.json`): passed with exit code 0.
- `/openapi.json` inspection: confirmed paths `["/health", "/api/v1/quotes", "/api/v1/quotes/{id}"]` and `"type": "string", "format": "uuid"` for UUID schemas.
