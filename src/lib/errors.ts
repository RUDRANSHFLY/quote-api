import type { ContentfulStatusCode } from 'hono/utils/http-status';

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
  constructor(message = 'Request validation failed', details?: SafeErrorDetail[]) {
    super(400, 'VALIDATION_ERROR', message, details);
  }
}

/** Missing or soft-deleted resource error mapped to HTTP 404. */
export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(404, 'NOT_FOUND', message);
  }
}

/** Duplicate submission or idempotency conflict error mapped to HTTP 409. */
export class ConflictError extends AppError {
  constructor(code: 'DUPLICATE_SUBMISSION' | 'IDEMPOTENCY_CONFLICT', message: string) {
    super(409, code, message);
  }
}

/** Rate-limit / throttling error mapped to HTTP 429. */
export class TooManyRequestsError extends AppError {
  constructor(message = 'Too many requests, please try again later') {
    super(429, 'RATE_LIMIT_EXCEEDED', message);
  }
}
