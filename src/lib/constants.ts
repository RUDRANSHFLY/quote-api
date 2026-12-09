export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  DUPLICATE_SUBMISSION: 'DUPLICATE_SUBMISSION',
  IDEMPOTENCY_CONFLICT: 'IDEMPOTENCY_CONFLICT',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  BAD_REQUEST: 'BAD_REQUEST',
  HTTP_ERROR: 'HTTP_ERROR',
  ROUTE_NOT_FOUND: 'ROUTE_NOT_FOUND',
  INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR',
} as const;

export const DEFAULT_ERROR_MESSAGES = {
  VALIDATION_FAILED: 'Request validation failed',
  RESOURCE_NOT_FOUND: 'Resource not found',
  RATE_LIMIT_EXCEEDED: 'Too many requests, please try again later',
  UNEXPECTED_ERROR: 'An unexpected error occurred',
} as const;

export const SENSITIVE_KEY_PATTERN =
  /contact|email|phone|authorization|cookie|token|password|secret/i;

export const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

export const REDACTED_VALUE = '[REDACTED]';
export const CIRCULAR_VALUE = '[Circular]';
