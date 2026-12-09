import { createHash } from 'node:crypto';
import type { CreateQuoteDto, PublicQuote, QuoteRow } from './quote.types.js';

/** Map a database row to a public quote DTO, excluding `contact` and internal fields. */
export function toPublicQuote(row: QuoteRow): PublicQuote {
  return {
    id: row.id,
    item: row.item,
    symptom: row.symptom,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Compute a deterministic SHA-256 content hash for idempotent quote deduplication. */
export function computePayloadHash(dto: CreateQuoteDto): string {
  const normalized = `${dto.item.toLowerCase()}\0${dto.symptom.toLowerCase()}\0${dto.contact.toLowerCase()}`;
  return createHash('sha256').update(normalized).digest('hex');
}

/** Check whether an incoming quote DTO matches an existing stored quote row exactly. */
export function isSamePayload(existing: QuoteRow, dto: CreateQuoteDto): boolean {
  return (
    existing.item === dto.item &&
    existing.symptom === dto.symptom &&
    existing.contact === dto.contact
  );
}

/** Detect SQLite unique constraint violations thrown by Drizzle/Bun SQLite. */
export function isUniqueConstraintError(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false;
  const record = err as { code?: unknown; message?: unknown };
  return (
    record.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
    (typeof record.message === 'string' && record.message.includes('UNIQUE constraint failed'))
  );
}
