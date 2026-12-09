# Plan 01: Project Initialization & Drizzle ORM SQLite Schema

**Status:** Completed (`ca0787a`, `97cdbde`)

## Objectives

1. Initialize a TypeScript Hono.js application running on Bun.
2. Integrate Drizzle ORM (`drizzle-orm/bun-sqlite`) and `drizzle-kit` with SQLite (`mydb.sqlite` via `DB_FILE_NAME`).
3. Define the `quotes` table schema with length constraints, unique idempotency key support, and soft-delete tracking.
4. Generate the initial SQLite migration and configure TypeScript build settings.

## Execution Plan

- [x] **Project & TypeScript setup**
  - Initialize `package.json` (`type: "module"`), `tsconfig.json` (`module: "NodeNext"`, `strict: true`, `noEmit: true`), `tsconfig.build.json` (`rootDir: "./src"`, `outDir: "./dist"`), and `src/index.ts`.
  - Add `.env.example` with `DB_FILE_NAME= mydb.sqlite` and configure `.gitignore` for `node_modules/`, `dist/`, `.env`, and logs.

- [x] **Drizzle configuration & database client**
  - Create `drizzle.config.ts` pointing to `./src/db/schema.ts`, outputting migrations to `./drizzle`, using `dialect: 'sqlite'` and `process.env.DB_FILE_NAME!`.
  - Create `src/db/database.ts` using `drizzle-orm/bun-sqlite` and `dotenv/config`.

- [x] **Quotes table schema (`src/db/schema.ts`)**
  - Define `quotes = sqliteTable('quotes', ...)`:
    - `id`: `text('id').primaryKey().$defaultFn(() => crypto.randomUUID())`
    - `item`: `text('item').notNull()` with SQLite `CHECK(length("item") between 1 and 255)`
    - `symptom`: `text('symptom').notNull()` with SQLite `CHECK(length("symptom") between 1 and 1000)`
    - `contact`: `text('contact').notNull()` with SQLite `CHECK(length("contact") between 5 and 255)`
    - `idempotencyKey`: `text('idempotency_key').notNull().unique()`
    - `createdAt`: `text('created_at').notNull().$defaultFn(() => new Date().toISOString())`
    - `updatedAt`: `text('updated_at').notNull().$defaultFn(() => new Date().toISOString())`
    - `deletedAt`: `text('deleted_at')` (nullable soft-delete timestamp)

- [x] **Migrations & npm scripts**
  - Add `db:generate`, `db:migrate`, `db:push`, `db:studio`, `dev`, `build`, and `start` scripts in `package.json`.
  - Generate initial migration `drizzle/20261208125708_lame_lady_vermin/migration.sql` and snapshot.
