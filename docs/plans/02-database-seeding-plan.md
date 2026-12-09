# Plan 02: Quotes Database Seeding

**Status:** Completed (`88cbd38`)

## Objectives

1. Provide realistic dummy repair quote records for local development and manual testing.
2. Make database seeding idempotent so repeated runs do not fail on unique constraints or insert duplicates.
3. Expose a `db:seed` command in `package.json`.

## Execution Plan

- [x] **Define seed fixtures (`src/db/seed-data.ts`)**
  - Export `NewQuote = typeof quotes.$inferInsert`.
  - Define `SEED_QUOTES: NewQuote[]` with 6 sample repair requests (`seed-quote-001` through `seed-quote-006`) covering varied devices, symptoms, email/phone contacts, and timestamps.
  - Include one soft-deleted sample record (`seed-quote-006` with `deletedAt` set) to verify active-only filtering.

- [x] **Implement idempotent seed runner (`src/db/seed.ts`)**
  - Insert `SEED_QUOTES` into `quotes` using `.onConflictDoNothing({ target: quotes.idempotencyKey })`.
  - Return inserted IDs and log a summary of newly seeded vs. total defined seed records.

- [x] **Wire package script**
  - Add `"db:seed": "bun run src/db/seed.ts"` to `package.json`.
