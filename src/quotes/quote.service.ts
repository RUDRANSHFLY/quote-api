import { ERROR_CODES } from '../lib/constants.js';
import { ConflictError, NotFoundError } from '../lib/errors.js';
import type { Logger } from '../lib/logger.js';
import { QUOTE_IDEMPOTENCY_PREFIX, QUOTE_MESSAGES } from './quote.constants.js';
import type { QuoteRepository } from './quote.repository.js';
import type {
  CreateQuoteDto,
  CreateQuoteResult,
  DeleteQuoteResult,
  ListQuotesQueryDto,
  ListQuotesResult,
  PublicQuote,
  QuoteRow,
  UpdateQuoteDto,
} from './quote.types.js';
import {
  computePayloadHash,
  isSamePayload,
  isUniqueConstraintError,
  toPublicQuote,
} from './quote.utils.js';

/** Business logic for quote requests, duplicate protection, and contact-safe logging. */
export class QuoteService {
  constructor(
    private readonly repository: QuoteRepository,
    private readonly logger: Logger
  ) {}

  createQuote(
    dto: CreateQuoteDto,
    idempotencyHeader?: string
  ): CreateQuoteResult {
    const trimmedHeader = idempotencyHeader?.trim();
    const hasHeader = Boolean(trimmedHeader && trimmedHeader.length > 0);
    const idempotencyKey = hasHeader
      ? `${QUOTE_IDEMPOTENCY_PREFIX.HEADER}${trimmedHeader}`
      : `${QUOTE_IDEMPOTENCY_PREFIX.CONTENT}${computePayloadHash(dto)}`;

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
        throw new ConflictError(
          ERROR_CODES.DUPLICATE_SUBMISSION,
          QUOTE_MESSAGES.DUPLICATE_SUBMISSION
        );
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

  listQuotes(query: ListQuotesQueryDto): ListQuotesResult {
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
  ): CreateQuoteResult {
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
        ERROR_CODES.IDEMPOTENCY_CONFLICT,
        QUOTE_MESSAGES.IDEMPOTENCY_CONFLICT
      );
    }

    this.logger.warn('quote_duplicate_blocked', {
      quoteId: existing.id,
      hasIdempotencyHeader: false,
    });
    throw new ConflictError(
      ERROR_CODES.DUPLICATE_SUBMISSION,
      QUOTE_MESSAGES.MATCHING_QUOTE_EXISTS
    );
  }
}
