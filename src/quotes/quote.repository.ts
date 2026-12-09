import { and, count, desc, eq, isNull } from 'drizzle-orm';
import type { DbClient } from '../db/database.js';
import { quotes } from '../db/schema.js';
import type {
  CreateQuoteRecordInput,
  PaginatedQuoteRows,
  QuotePaginationParams,
  QuoteRow,
  UpdateQuoteRecordInput,
} from './quote.types.js';

/** SQLite repository encapsulating all Drizzle queries for `quotes`. */
export class QuoteRepository {
  constructor(private readonly db: DbClient) {}

  create(input: CreateQuoteRecordInput): QuoteRow {
    return this.db.insert(quotes).values(input).returning().get();
  }

  findActiveById(id: string): QuoteRow | undefined {
    return this.db
      .select()
      .from(quotes)
      .where(and(eq(quotes.id, id), isNull(quotes.deletedAt)))
      .get();
  }

  findByIdempotencyKey(idempotencyKey: string): QuoteRow | undefined {
    return this.db
      .select()
      .from(quotes)
      .where(eq(quotes.idempotencyKey, idempotencyKey))
      .get();
  }

  findAllActive(pagination: QuotePaginationParams): PaginatedQuoteRows {
    const items = this.db
      .select()
      .from(quotes)
      .where(isNull(quotes.deletedAt))
      .orderBy(desc(quotes.createdAt))
      .limit(pagination.limit)
      .offset(pagination.offset)
      .all();

    const countRow = this.db
      .select({ total: count() })
      .from(quotes)
      .where(isNull(quotes.deletedAt))
      .get();

    return {
      items,
      total: countRow?.total ?? 0,
    };
  }

  updateActiveById(id: string, patch: UpdateQuoteRecordInput): QuoteRow | undefined {
    return this.db
      .update(quotes)
      .set(patch)
      .where(and(eq(quotes.id, id), isNull(quotes.deletedAt)))
      .returning()
      .get();
  }

  softDeleteById(id: string, deletedAt: string): QuoteRow | undefined {
    return this.db
      .update(quotes)
      .set({ deletedAt, updatedAt: deletedAt })
      .where(and(eq(quotes.id, id), isNull(quotes.deletedAt)))
      .returning()
      .get();
  }
}
