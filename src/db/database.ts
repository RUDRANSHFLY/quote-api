import 'dotenv/config';
import { drizzle } from 'drizzle-orm/bun-sqlite';

/** Create a Drizzle SQLite database client for the given file path or `:memory:`. */
export function createDatabase(source: string = process.env.DB_FILE_NAME!) {
  return drizzle({ connection: { source } });
}

export type DbClient = ReturnType<typeof createDatabase>;

export const db: DbClient = createDatabase();
