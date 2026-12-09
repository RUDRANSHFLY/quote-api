# Project Plans

Implementation plans documenting the design and delivery milestones for the Repair Shop Quote Request API:

1. [01-database-drizzle-schema-plan.md](./01-database-drizzle-schema-plan.md) — Hono + Bun initialization, Drizzle ORM + `bun:sqlite` integration, `quotes` schema, and SQLite migrations (`ca0787a`, `97cdbde`).
2. [02-database-seeding-plan.md](./02-database-seeding-plan.md) — Idempotent database seed script and fixture records (`88cbd38`).
3. [03-quote-crud-api-and-openapi-plan.md](./03-quote-crud-api-and-openapi-plan.md) — Core infrastructure, layered Quote CRUD API, Zod OpenAPI 3.1 / Swagger UI docs, contact redaction, duplicate protection, and integration tests (`66ff16e`, `7d554a0`, `dfec4c8`, `a9e4b48`).
4. [04-quote-api-v1-refactor-plan.md](./04-quote-api-v1-refactor-plan.md) — `/api/v1` base path routing, Zod v4 `z.uuid()` deprecation fix, and extraction of `quote.types.ts` and `quote.utils.ts` (`f5b93c4`).
5. [05-request-throttling-plan.md](./05-request-throttling-plan.md) — Per-client fixed-window `/api/v1/*` request throttling middleware, `429` OpenAPI docs, and integration tests.
