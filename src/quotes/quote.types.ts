import type { z } from '@hono/zod-openapi';
import type { quotes } from '../db/schema.js';
import type {
  CreateQuoteBodySchema,
  DeleteQuoteResultSchema,
  ListQuotesQuerySchema,
  PublicQuoteSchema,
  UpdateQuoteBodySchema,
} from './quote.dto.js';

export type QuoteRow = typeof quotes.$inferSelect;

export type CreateQuoteDto = z.infer<typeof CreateQuoteBodySchema>;
export type UpdateQuoteDto = z.infer<typeof UpdateQuoteBodySchema>;
export type ListQuotesQueryDto = z.infer<typeof ListQuotesQuerySchema>;
export type PublicQuote = z.infer<typeof PublicQuoteSchema>;
export type DeleteQuoteResult = z.infer<typeof DeleteQuoteResultSchema>;

export interface CreateQuoteRecordInput {
  item: string;
  symptom: string;
  contact: string;
  idempotencyKey: string;
}

export interface UpdateQuoteRecordInput {
  item?: string;
  symptom?: string;
  contact?: string;
  updatedAt: string;
}

export interface QuotePaginationParams {
  limit: number;
  offset: number;
}

export interface PaginatedQuoteRows {
  items: QuoteRow[];
  total: number;
}

export interface CreateQuoteResult {
  quote: PublicQuote;
  replayed: boolean;
}

export interface ListQuotesResult {
  items: PublicQuote[];
  total: number;
  limit: number;
  offset: number;
}
