import { db } from './database.js';
import { quotes } from './schema.js';
import { SEED_QUOTES } from './seed-data.js';

const inserted = db
  .insert(quotes)
  .values(SEED_QUOTES)
  .onConflictDoNothing({ target: quotes.idempotencyKey })
  .returning({ id: quotes.id })
  .all();

console.log(
  `Seeded ${inserted.length} quote(s) (${SEED_QUOTES.length} total seed records defined).`
);
