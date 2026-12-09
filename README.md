# Repair Shop Quote Request API

A privacy-aware REST API for managing repair shop quote requests, built with a modular vertical-slice architecture, OpenAPI 3.1 documentation, duplicate submission protection, PII-safe logging, and per-client request throttling.

## Tech Stack

- **Runtime:** [Bun](https://bun.sh/)
- **Language:** [TypeScript](https://www.typescriptlang.org/) (`strict: true`)
- **Framework:** [Hono](https://hono.dev/) (`@hono/zod-openapi`, `@hono/swagger-ui`)
- **ORM:** [Drizzle ORM](https://orm.drizzle.team/) (`drizzle-orm/bun-sqlite`, `drizzle-kit`)
- **Database:** SQLite via `bun:sqlite`
- **Validation & API Docs:** [Zod v4](https://zod.dev/), OpenAPI 3.1, Swagger UI

## Prerequisites

- [Bun](https://bun.sh/docs/installation) (`>= 1.x`) installed on your machine

## Installation & Local Setup

1. **Clone the repository and install dependencies:**

   ```bash
   git clone <repository-url>
   cd quote-api
   bun install
   ```

2. **Configure environment variables:**

   ```bash
   cp .env.example .env
   ```

   Environment variables in `.env.example`:

   | Variable | Default | Description |
   | --- | --- | --- |
   | `DB_FILE_NAME` | `mydb.sqlite` | SQLite database file path (or `:memory:`) |
   | `AUTO_SEED` | `false` | Set to `true` to idempotently insert sample quotes on startup |
   | `RATE_LIMIT_WINDOW_MS` | `60000` | Fixed-window throttling duration in milliseconds |
   | `RATE_LIMIT_MAX_REQUESTS` | `60` | Max `/api/v1/*` requests per client per window |

3. **Apply database migrations and seed sample data:**

   ```bash
   bun run db:migrate
   bun run db:seed
   ```

4. **Start the development server:**

   ```bash
   bun run dev
   ```

   By default, Bun serves the app at `http://localhost:3000`.

## Available Scripts

| Command | Description |
| --- | --- |
| `bun run dev` | Start development server with hot reload (`src/index.ts`) |
| `bun run build` | Compile TypeScript build output to `dist/` |
| `bun run start` | Run the application with Bun |
| `bun test` | Run the isolated integration test suite |
| `bunx tsc --noEmit` | Run strict TypeScript type checking |
| `bun run db:generate` | Generate Drizzle SQL migrations from `src/db/schema.ts` |
| `bun run db:migrate` | Apply pending SQLite migrations |
| `bun run db:push` | Push schema directly to SQLite |
| `bun run db:seed` | Populate SQLite with idempotent sample quote rows |
| `bun run db:studio` | Launch Drizzle Studio to inspect SQLite data |

## API Endpoints

### System & Documentation

- `GET /health` — Service health check (not throttled)
- `GET /openapi.json` — OpenAPI 3.1 JSON specification
- `GET /docs` — Interactive Swagger UI

### Quotes (`/api/v1/quotes`)

- `POST /api/v1/quotes` — Create a quote request (supports optional `Idempotency-Key` header and SHA-256 content deduplication)
- `GET /api/v1/quotes` — List active quotes with `limit` and `offset` pagination
- `GET /api/v1/quotes/:id` — Fetch an active quote by UUID
- `PATCH /api/v1/quotes/:id` — Update `item`, `symptom`, or `contact` on an active quote
- `DELETE /api/v1/quotes/:id` — Soft-delete a quote (`deletedAt` timestamp)

### Built-in Safeguards

- **Contact Privacy:** `contact`, `idempotencyKey`, and `deletedAt` are never returned in HTTP responses, and sensitive keys/emails are redacted from all structured logs.
- **Duplicate Protection:** Replaying the same `Idempotency-Key` and payload returns `200`; conflicting payloads return `409 IDEMPOTENCY_CONFLICT`; duplicate content without a key returns `409 DUPLICATE_SUBMISSION`.
- **Throttling:** Fixed-window per-client rate limiting on `/api/v1/*` with `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, and `Retry-After` headers (`429 RATE_LIMIT_EXCEEDED` when exceeded).

## Documentation

- [AGENTS.md](./AGENTS.md) — AI & contributor engineering rules, one-folder-one-API structure, TypeScript strictness, DRY/YAGNI/KISS guidelines
- [docs/architecture.md](./docs/architecture.md) — Layered architecture, request lifecycle, error envelopes, and security/throttling design
- [docs/plans/README.md](./docs/plans/README.md) — Implementation milestone plans
