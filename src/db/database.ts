import 'dotenv/config';
import { drizzle } from 'drizzle-orm/bun-sqlite';
import {
  AUTO_SEED_TRUE_VALUE,
  DEFAULT_LOCAL_DB_FILE,
  IN_MEMORY_DB_SOURCE,
  QUOTES_BOOTSTRAP_SQL,
  QUOTES_TABLE_EXISTS_SQL,
  VERCEL_ENV_FLAG,
  VERCEL_TMP_DB_FILE,
  VERCEL_TMP_DIR_PREFIX,
} from './database.constants.js';
import { seedQuotes } from './seed-data.js';

function resolveDefaultDatabaseSource(): string {
  if (process.env.VERCEL === VERCEL_ENV_FLAG) {
    const configured = process.env.DB_FILE_NAME?.trim();
    if (
      configured === IN_MEMORY_DB_SOURCE ||
      configured?.startsWith(VERCEL_TMP_DIR_PREFIX)
    ) {
      return configured;
    }
    return VERCEL_TMP_DB_FILE;
  }

  return process.env.DB_FILE_NAME?.trim() || DEFAULT_LOCAL_DB_FILE;
}

function hasQuotesTable(targetDb: DbClient): boolean {
  const row = targetDb.$client.query<{ name: string }, []>(QUOTES_TABLE_EXISTS_SQL).get();
  return Boolean(row);
}

/** Create a Drizzle SQLite database client for the given file path or `:memory:`. */
export function createDatabase(source: string = resolveDefaultDatabaseSource()) {
  return drizzle({ connection: { source } });
}

export type DbClient = ReturnType<typeof createDatabase>;

export const db: DbClient = createDatabase();

if (process.env.VERCEL === VERCEL_ENV_FLAG) {
  db.$client.run(QUOTES_BOOTSTRAP_SQL);
}

if (
  process.env.AUTO_SEED?.trim().toLowerCase() === AUTO_SEED_TRUE_VALUE &&
  hasQuotesTable(db)
) {
  seedQuotes(db);
}
