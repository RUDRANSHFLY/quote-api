# AGENTS.md

Engineering rules, architecture conventions, and AI development guidelines for the **Repair Shop Quote Request API**.

## Tech Stack

- **Runtime:** Bun (`bun test`, `bun run`)
- **Language:** TypeScript (`strict: true`, ESM with `NodeNext` `.js` relative imports)
- **Web & OpenAPI:** Hono (`@hono/zod-openapi`, `@hono/swagger-ui`)
- **Validation:** Zod v4 (`z.uuid()`, not deprecated `z.string().uuid()`)
- **ORM & Database:** Drizzle ORM (`drizzle-orm/bun-sqlite`, `drizzle-kit`) on `bun:sqlite`

## Project Structure: One Folder, One API

Every API resource MUST live in its own vertical-slice folder under `src/<resource>/` (for example, `src/quotes/`). Do not scatter resource-specific logic across unrelated directories.

### Standard Feature Module Layout (`src/<resource>/`)

| File | Responsibility |
| --- | --- |
| `<resource>.routes.ts` | Registers OpenAPI routes onto an `OpenAPIHono<AppEnv>` sub-router |
| `<resource>.openapi.ts` | Defines `createRoute(...)` OpenAPI 3.1 contracts (methods, paths, inputs, responses) |
| `<resource>.controller.ts` | Thin HTTP adapter: reads `c.req.valid(...)`, delegates to service, returns formatted `c.json(...)` |
| `<resource>.service.ts` | Business rules, idempotency/conflict checks, structured logging, error throwing |
| `<resource>.repository.ts` | Drizzle ORM database queries only; zero HTTP or business logic |
| `<resource>.dto.ts` | Zod schemas for request validation and OpenAPI response contracts |
| `<resource>.types.ts` | All TypeScript types/interfaces and `z.infer<...>` DTO types for the module |
| `<resource>.constants.ts` | Module constants (field limits, pagination defaults, key prefixes, domain messages) |
| `<resource>.utils.ts` | Pure, stateless helper functions (mappers, hashing, error predicates) |

### Shared Modules

- `src/app.ts` & `src/app.constants.ts` — App composition (`createApp`), global hooks, `/health`, `/openapi.json`, `/docs`, and `/api/v1` mounting
- `src/db/` — Database factory (`createDatabase`), Drizzle schema (`schema.ts`), and idempotent seeding (`seed.ts`, `seed-data.ts`)
- `src/lib/` — Cross-cutting helpers (`errors.ts`, `logger.ts`, `response.ts`, and `constants.ts`)
- `src/middleware/` — HTTP middlewares (`request-logger.ts`, `rate-limiter.ts`, and `middleware.constants.ts`)
- `tests/` — Integration tests using `:memory:` SQLite and an in-memory `Logger` sink

## TypeScript Rules

- **Never use `any`:** Forbidden everywhere (`: any`, `as any`, `<any>`, `ZodTypeAny`).
- **Use proper types:**
  - Prefer explicit `interface` / `type` declarations in `<resource>.types.ts`.
  - Derive DTO types from Zod schemas with `z.infer<typeof Schema>` and Drizzle row types with `typeof table.$inferSelect`.
  - Use `unknown` for untrusted errors/values and narrow with `typeof`, `instanceof`, or type guards before accessing properties.
  - Use generics (`<T extends z.ZodType>`) rather than loose untyped parameters.
- **Keep imports strict:** Use `import type` for type-only imports and `.js` extensions on all relative imports (`./quote.types.js`).

## Engineering Principles

- **DRY (Don't Repeat Yourself):** Reuse shared response builders (`fail`, `createSuccessSchema`, `createPaginatedSuccessSchema`), error classes (`AppError` subclasses), and centralized constants instead of duplicating schemas, error payloads, or validation rules.
- **YAGNI (You Aren't Gonna Need It):** Build only what the current feature requires. Do not add speculative abstractions, unused configuration hooks, or unrequested endpoints.
- **KISS (Keep It Simple, Stupid):** Favor small, single-purpose functions, shallow control flow with early returns, and direct synchronous `bun:sqlite` Drizzle calls over over-engineered layers.

## Constants Rule

Do **not** leave magic numbers, header names, error codes, regex patterns, or repeated messages inline inside middleware, controllers, services, DTOs, or `app.ts`:

- Place resource constants in `src/<resource>/<resource>.constants.ts`.
- Place middleware constants in `src/middleware/middleware.constants.ts`.
- Place shared library constants (error codes, default messages, redaction patterns) in `src/lib/constants.ts`.
- Place app/OpenAPI/Swagger configuration constants in `src/app.constants.ts`.

## Non-Negotiable API Invariants

1. **PII / Contact Privacy:** Never return `contact`, `idempotencyKey`, or `deletedAt` in HTTP responses (`PublicQuoteSchema`). Never log raw `contact`, `email`, `phone`, `token`, `secret`, or authorization headers—route all logs through `Logger`.
2. **Standard Envelopes:** Every success and error response must match `createSuccessSchema` / `createPaginatedSuccessSchema` / `ErrorResponseSchema` and include `requestId`.
3. **Request Throttling:** All `/api/v1/*` routes pass through `rateLimiter`; keep `/health`, `/openapi.json`, and `/docs` unthrottled and keep `429` documented in OpenAPI route specs.
4. **Testable Dependencies:** Inject `db`, `logger`, and `rateLimit` (including custom `now` clocks) via `createApp(options)` so tests run deterministically in isolation without touching `mydb.sqlite` or spawning timers.

## Verification Checklist

Run these commands after any code change and ensure all pass before finishing:

```bash
bun test
bunx tsc --noEmit
bun run build
```

When adding or modifying a major feature, also document or update the corresponding plan under [docs/plans/](./docs/plans/README.md) and update [docs/architecture.md](./docs/architecture.md) if system boundaries change.
