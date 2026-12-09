export const DEFAULT_LOCAL_DB_FILE = 'mydb.sqlite';
export const VERCEL_TMP_DB_FILE = '/tmp/mydb.sqlite';
export const VERCEL_ENV_FLAG = '1';
export const AUTO_SEED_TRUE_VALUE = 'true';
export const IN_MEMORY_DB_SOURCE = ':memory:';
export const VERCEL_TMP_DIR_PREFIX = '/tmp/';

export const QUOTES_TABLE_EXISTS_SQL =
  "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'quotes'";

export const QUOTES_BOOTSTRAP_SQL = `
CREATE TABLE IF NOT EXISTS \`quotes\` (
  \`id\` text PRIMARY KEY,
  \`item\` text NOT NULL,
  \`symptom\` text NOT NULL,
  \`contact\` text NOT NULL,
  \`idempotency_key\` text NOT NULL UNIQUE,
  \`created_at\` text NOT NULL,
  \`updated_at\` text NOT NULL,
  \`deleted_at\` text,
  CONSTRAINT "item_len" CHECK(length("item") between 1 and 255),
  CONSTRAINT "symptom_len" CHECK(length("symptom") between 1 and 1000),
  CONSTRAINT "contact_len" CHECK(length("contact") between 5 and 255)
);`;
