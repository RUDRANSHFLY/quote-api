import { createHash } from 'node:crypto';
import { ConflictError, NotFoundError } from '../lib/errors.js';
import type { Logger } from '../lib/logger.js';
import {
  toPublicQuote,
  type CreateQuoteDto,
  type DeleteQuoteResult,
  type ListQuotesQueryDto,
  type PublicQuote,
  type QuoteRow,
  type UpdateQuoteDto,
} from './quote.dto.js';
import type { QuoteRepository } from './quote.repository.js';

function computePayloadHash(dto: CreateQuoteDto): string {
  const normalized = `${dto.item.toLowerCase()}\0${dto.symptom.toLowerCase()}\0${dto.contact.toLowerCase()}`;
  return createHash('sha256').update(normalized).digest('hex');
}

function isSamePayload(existing: QuoteRow, dto: CreateQuoteDto): boolean {
  return (
    existing.item === dto.item &&
    existing.symptom === dto.symptom &&
    existing.contact === dto.contact
  );
}

function isUniqueConstraintError(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false;
  const record = err as { code?: unknown; message?: unknown };
  return (
    record.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
    (typeof record.message === 'string' && record.message.includes('UNIQUE constraint failed'))
  );
}

/** Business logic for quote requests, duplicate protection, and contact-safe logging. */
export class QuoteService {
  constructor(
    private readonly repository: QuoteRepository,
    private readonly logger: Logger
  ) {}

  createQuote(
    dto: CreateQuoteDto,
    idempotencyHeader?: string
  ): { quote: PublicQuote; replayed: boolean } {
    const trimmedHeader = idempotencyHeader?.trim();
    const hasHeader = Boolean(trimmedHeader && trimmedHeader.length > 0);
    const idempotencyKey = hasHeader
      ? `key:${trimmedHeader}`
      : `content:${computePayloadHash(dto)}`;

    const existing = this.repository.findByIdempotencyKey(idempotencyKey);
    if (existing) {
      return this.handleExistingKey(existing, dto, hasHeader);
    }

    try {
      const created = this.repository.create({
        item: dto.item,
        symptom: dto.symptom,
        contact: dto.contact,
        idempotencyKey,
      });

      this.logger.info('quote_created', {
        quoteId: created.id,
        itemLength: created.item.length,
        hasIdempotencyHeader: hasHeader,
      });

      return { quote: toPublicQuote(created), replayed: false };
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        const raced = this.repository.findByIdempotencyKey(idempotencyKey);
        if (raced) {
          return this.handleExistingKey(raced, dto, hasHeader);
        }
        throw new ConflictError('DUPLICATE_SUBMISSION', 'Duplicate quote request detected');
      }
      throw err;
    }
  }

  getQuoteById(id: string): PublicQuote {
    const row = this.repository.findActiveById(id);
    if (!row) {
      this.logger.warn('quote_not_found', { quoteId: id });
      throw new NotFoundError(`Quote ${id} not found`);
    }

    this.logger.info('quote_fetched', { quoteId: row.id });
    return toPublicQuote(row);
  }

  listQuotes(query: ListQuotesQueryDto): {
    items: PublicQuote[];
    total: number;
    limit: number;
    offset: number;
  } {
    const { items, total } = this.repository.findAllActive({
      limit: query.limit,
      offset: query.offset,
    });

    this.logger.info('quotes_listed', {
      count: items.length,
      total,
      limit: query.limit,
      offset: query.offset,
    });

    return {
      items: items.map(toPublicQuote),
      total,
      limit: query.limit,
      offset: query.offset,
    };
  }

  updateQuote(id: string, dto: UpdateQuoteDto): PublicQuote {
    const updated = this.repository.updateActiveById(id, {
      ...(dto.item !== undefined ? { item: dto.item } : {}),
      ...(dto.symptom !== undefined ? { symptom: dto.symptom } : {}),
      ...(dto.contact !== undefined ? { contact: dto.contact } : {}),
      updatedAt: new Date().toISOString(),
    });

    if (!updated) {
      this.logger.warn('quote_not_found', { quoteId: id, operation: 'update' });
      throw new NotFoundError(`Quote ${id} not found`);
    }

    this.logger.info('quote_updated', {
      quoteId: updated.id,
      updatedFields: Object.keys(dto),
    });

    return toPublicQuote(updated);
  }

  deleteQuote(id: string): DeleteQuoteResult {
    const deletedAt = new Date().toISOString();
    const deleted = this.repository.softDeleteById(id, deletedAt);

    if (!deleted) {
      this.logger.warn('quote_not_found', { quoteId: id, operation: 'delete' });
      throw new NotFoundError(`Quote ${id} not found`);
    }

    this.logger.info('quote_deleted', { quoteId: deleted.id });

    return {
      id: deleted.id,
      deleted: true,
      deletedAt,
    };
  }

  private handleExistingKey(
    existing: QuoteRow,
    dto: CreateQuoteDto,
    hasHeader: boolean
  ): { quote: PublicQuote; replayed: boolean } {
    if (hasHeader && existing.deletedAt === null && isSamePayload(existing, dto)) {
      this.logger.info('quote_replayed', {
        quoteId: existing.id,
        hasIdempotencyHeader: true,
      });
      return { quote: toPublicQuote(existing), replayed: true };
    }

    if (hasHeader) {
      this.logger.warn('quote_idempotency_conflict', {
        quoteId: existing.id,
        hasIdempotencyHeader: true,
      });
      throw new ConflictError(
        'IDEMPOTENCY_CONFLICT',
        'Idempotency-Key has already been used with a different or deleted quote request'
      );
    }

    this.logger.warn('quote_duplicate_blocked', {
      quoteId: existing.id,
      hasIdempotencyHeader: false,
    });
    throw new ConflictError(
      'DUPLICATE_SUBMISSION',
      'A matching quote request has already been submitted'
    );
  }
}
