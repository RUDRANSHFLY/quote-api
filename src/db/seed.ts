import { db } from './database.js';
import { SEED_QUOTES, seedQuotes } from './seed-data.js';

const insertedCount = seedQuotes(db);

console.log(
  `Seeded ${insertedCount} quote(s) (${SEED_QUOTES.length} total seed records defined).`
);
