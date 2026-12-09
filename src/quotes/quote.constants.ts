export const QUOTE_FIELD_LIMITS = {
  ITEM_MIN: 1,
  ITEM_MAX: 255,
  SYMPTOM_MIN: 1,
  SYMPTOM_MAX: 1000,
  CONTACT_MIN: 5,
  CONTACT_MAX: 255,
  IDEMPOTENCY_KEY_MIN: 1,
  IDEMPOTENCY_KEY_MAX: 128,
} as const;

export const QUOTE_PAGINATION = {
  LIMIT_MIN: 1,
  LIMIT_MAX: 100,
  DEFAULT_LIMIT: 20,
  OFFSET_MIN: 0,
  DEFAULT_OFFSET: 0,
} as const;

export const QUOTE_IDEMPOTENCY_PREFIX = {
  HEADER: 'key:',
  CONTENT: 'content:',
} as const;

export const QUOTE_MESSAGES = {
  UPDATE_REQUIRES_FIELD: 'At least one field (item, symptom, or contact) must be provided',
  DUPLICATE_SUBMISSION: 'Duplicate quote request detected',
  MATCHING_QUOTE_EXISTS: 'A matching quote request has already been submitted',
  IDEMPOTENCY_CONFLICT:
    'Idempotency-Key has already been used with a different or deleted quote request',
} as const;
