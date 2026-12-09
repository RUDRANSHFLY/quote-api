# Architecture Overview

This document describes the runtime request flow, module boundaries, and operational safeguards for the **Repair Shop Quote Request API**. For coding rules and module file layouts, see [AGENTS.md](../AGENTS.md).

## Request Lifecycle

```mermaid
flowchart LR
  Client["Client Request"] --> ReqLogger["requestLogger\n(X-Request-Id + Timing)"]
  ReqLogger --> SystemRoutes{"System Route?\n/health, /docs, /openapi.json"}
  SystemRoutes -- Yes --> SystemHandler["System / Docs Handler"]
  SystemRoutes -- No (/api/v1/*) --> Throttle["rateLimiter\n(Fixed-Window Per Client)"]
  Throttle -- Over Limit --> Err429["429 RATE_LIMIT_EXCEEDED\n+ Retry-After"]
  Throttle -- Allowed --> ZodVal["OpenAPI Zod Validation\n(+ defaultHook 400)"]
  ZodVal --> Controller["QuoteController"]
  Controller --> Service["QuoteService"]
  Service --> Repository["QuoteRepository\n(Drizzle ORM)"]
  Repository --> SQLite[("bun:sqlite")]
```

## Layer Responsibilities

1. **Middleware (`src/middleware/`)**
   - `requestLogger`: Attaches or propagates `X-Request-Id`, measures request latency, and logs `request_completed` or `request_failed`.
   - `rateLimiter`: Enforces fixed-window per-client throttling on `/api/v1/*` using `cf-connecting-ip`, `x-forwarded-for`, or `x-real-ip`, sets `X-RateLimit-*` headers, and emits `429 RATE_LIMIT_EXCEEDED` with `Retry-After` when exceeded.
2. **Routing & Contracts (`*.routes.ts`, `*.openapi.ts`, `*.dto.ts`)**
   - `OpenAPIHono` validates `header`, `param`, `query`, and `json` inputs against Zod schemas.
   - Validation failures are formatted uniformly by `defaultHook` in `src/app.ts` into `ErrorResponseSchema`.
   - OpenAPI 3.1 JSON is served at `/openapi.json` and Swagger UI at `/docs`.
3. **Controller (`*.controller.ts`)**
   - Extracts validated inputs (`c.req.valid(...)`), calls the service, and builds `{ success: true, data, meta?, requestId }` responses.
4. **Service (`*.service.ts`)**
   - Owns business rules, duplicate submission protection (`Idempotency-Key` replay/conflict or SHA-256 payload hash deduplication), soft-delete checks, and safe structured log events.
5. **Repository (`*.repository.ts`)**
   - Encapsulates Drizzle ORM queries against `src/db/schema.ts` and excludes soft-deleted rows (`deletedAt IS NULL`) on active lookups/updates.

## Error Envelope & Status Mapping

All error responses use `fail(c, statusCode, code, message, details?)` from [src/lib/response.ts](../src/lib/response.ts):

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [
      {
        "field": "item",
        "code": "too_small",
        "message": "Too small: expected string to have >=1 characters"
      }
    ]
  },
  "requestId": "uuid"
}
```

| Error Class | HTTP Status | Error Code |
| --- | --- | --- |
| `ValidationError` / `defaultHook` | `400` | `VALIDATION_ERROR` |
| `HTTPException` (malformed JSON) | `400` / status | `BAD_REQUEST` / `HTTP_ERROR` |
| `NotFoundError` | `404` | `NOT_FOUND` |
| Unmatched route (`notFound`) | `404` | `ROUTE_NOT_FOUND` |
| `ConflictError` | `409` | `DUPLICATE_SUBMISSION` \| `IDEMPOTENCY_CONFLICT` |
| `TooManyRequestsError` / `rateLimiter` | `429` | `RATE_LIMIT_EXCEEDED` |
| Unhandled exception (`onError`) | `500` | `INTERNAL_SERVER_ERROR` |

## Privacy & Log Redaction

- **DTO Boundary:** `toPublicQuote` in [src/quotes/quote.utils.ts](../src/quotes/quote.utils.ts) omits `contact`, `idempotencyKey`, and `deletedAt` from every quote response.
- **Log Boundary:** `sanitizeForLog` in [src/lib/logger.ts](../src/lib/logger.ts) recursively replaces keys matching `SENSITIVE_KEY_PATTERN` and embedded email strings with `[REDACTED]` before writing JSON logs.
- **Error Boundary:** `defaultHook` logs field paths, codes, and messages without echoing rejected input values (such as a submitted `contact`).
