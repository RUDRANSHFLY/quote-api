import type { ContentfulStatusCode } from 'hono/utils/http-status';
import { DEFAULT_ERROR_MESSAGES, ERROR_CODES } from './constants.js';

export interface SafeErrorDetail {
  field?: string;
  code: string;
  message: string;
}

/** Base application error carrying HTTP status and structured error code. */
export class AppError extends Error {
  readonly statusCode: ContentfulStatusCode;
  readonly code: string;
  readonly details?: SafeErrorDetail[];

  constructor(
    statusCode: ContentfulStatusCode,
    code: string,
    message: string,
    details?: SafeErrorDetail[]
  ) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

/** Input validation error mapped to HTTP 400. */
export class ValidationError extends AppError {
  constructor(
    message: string = DEFAULT_ERROR_MESSAGES.VALIDATION_FAILED,
    details?: SafeErrorDetail[]
  ) {
    super(400, ERROR_CODES.VALIDATION_ERROR, message, details);
  }
}

/** Missing or soft-deleted resource error mapped to HTTP 404. */
export class NotFoundError extends AppError {
  constructor(message: string = DEFAULT_ERROR_MESSAGES.RESOURCE_NOT_FOUND) {
    super(404, ERROR_CODES.NOT_FOUND, message);
  }
}

/** Duplicate submission or idempotency conflict error mapped to HTTP 409. */
export class ConflictError extends AppError {
  constructor(
    code: typeof ERROR_CODES.DUPLICATE_SUBMISSION | typeof ERROR_CODES.IDEMPOTENCY_CONFLICT,
    message: string
  ) {
    super(409, code, message);
  }
}

/** Rate-limit / throttling error mapped to HTTP 429. */
export class TooManyRequestsError extends AppError {
  constructor(message: string = DEFAULT_ERROR_MESSAGES.RATE_LIMIT_EXCEEDED) {
    super(429, ERROR_CODES.RATE_LIMIT_EXCEEDED, message);
  }
}
