export const API_V1_PREFIX = '/api/v1';

export const SYSTEM_PATHS = {
  HEALTH: '/health',
  OPENAPI_JSON: '/openapi.json',
  DOCS: '/docs',
} as const;

export const OPENAPI_DOCUMENT_CONFIG = {
  openapi: '3.1.0',
  info: {
    title: 'Repair Shop Quote Request API',
    version: '1.0.0',
    description:
      'Quote request API with Zod validation, duplicate submission protection, contact redaction, and Swagger UI.',
  },
} as const;

export const SWAGGER_UI_CONFIG = {
  url: SYSTEM_PATHS.OPENAPI_JSON,
  title: 'Quote Request API Docs',
  docExpansion: 'list',
  deepLinking: true,
  displayRequestDuration: true,
  filter: true,
  tryItOutEnabled: true,
  requestSnippetsEnabled: true,
} as const;
