import type { DbClient } from './database.js';
import { quotes } from './schema.js';

export type NewQuote = typeof quotes.$inferInsert;

export const SEED_QUOTES: NewQuote[] = [
  {
    item: 'MacBook Pro 14-inch (2023)',
    symptom:
      'Display flickers intermittently when opening past 90 degrees and shows faint vertical lines near the hinge.',
    contact: 'alex.rivera@example.com',
    idempotencyKey: 'seed-quote-001',
    createdAt: '2026-12-01T09:15:00.000Z',
    updatedAt: '2026-12-01T09:15:00.000Z',
    deletedAt: null,
  },
  {
    item: 'iPhone 15 Pro',
    symptom:
      'Battery drains from 80% to 10% within an hour and the rear glass is slightly lifting near the volume buttons.',
    contact: '+1-555-0142',
    idempotencyKey: 'seed-quote-002',
    createdAt: '2026-12-02T14:30:00.000Z',
    updatedAt: '2026-12-02T14:30:00.000Z',
    deletedAt: null,
  },
  {
    item: 'Sony WH-1000XM5 Headphones',
    symptom:
      'Left earcup emits intermittent static noise whenever Active Noise Cancellation is enabled.',
    contact: 'priya.nair@example.com',
    idempotencyKey: 'seed-quote-003',
    createdAt: '2026-12-03T11:05:00.000Z',
    updatedAt: '2026-12-03T11:05:00.000Z',
    deletedAt: null,
  },
  {
    item: 'Nintendo Switch OLED',
    symptom:
      'Right Joy-Con rail does not latch securely and fails to charge when attached in handheld mode.',
    contact: 'sam.chen@example.com',
    idempotencyKey: 'seed-quote-004',
    createdAt: '2026-12-04T16:45:00.000Z',
    updatedAt: '2026-12-04T16:45:00.000Z',
    deletedAt: null,
  },
  {
    item: 'Samsung Galaxy S24 Ultra',
    symptom:
      'USB-C charging port only connects at a specific cable angle and fast charging fails to trigger.',
    contact: '+1-555-0189',
    idempotencyKey: 'seed-quote-005',
    createdAt: '2026-12-05T08:20:00.000Z',
    updatedAt: '2026-12-05T08:20:00.000Z',
    deletedAt: null,
  },
  {
    item: 'iPad Air (5th Gen)',
    symptom:
      'Cracked digitizer glass in the top-right corner with dead touch zones along the status bar.',
    contact: 'jordan.lee@example.com',
    idempotencyKey: 'seed-quote-006',
    createdAt: '2026-12-06T13:10:00.000Z',
    updatedAt: '2026-12-07T10:00:00.000Z',
    deletedAt: '2026-12-07T10:00:00.000Z',
  },
];

/** Idempotently insert fixture quotes into `targetDb`, returning the newly inserted row count. */
export function seedQuotes(targetDb: DbClient): number {
  const inserted = targetDb
    .insert(quotes)
    .values(SEED_QUOTES)
    .onConflictDoNothing({ target: quotes.idempotencyKey })
    .returning({ id: quotes.id })
    .all();

  return inserted.length;
}
