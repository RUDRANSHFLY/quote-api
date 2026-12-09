import { beforeEach, describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createApp, type CreateAppOptions } from '../src/app.js';
import { createDatabase, type DbClient } from '../src/db/database.js';
import { SEED_QUOTES, seedQuotes } from '../src/db/seed-data.js';
import { Logger, type LogEntry } from '../src/lib/logger.js';

const MIGRATION_SQL = readFileSync(
  resolve(import.meta.dir, '../drizzle/20261208125708_lame_lady_vermin/migration.sql'),
  'utf8'
);

interface TestContext {
  app: ReturnType<typeof createApp>;
  db: DbClient;
  logs: LogEntry[];
}

function createTestContext(
  rateLimit?: CreateAppOptions['rateLimit']
): TestContext {
  const db = createDatabase(':memory:');
  db.$client.run(MIGRATION_SQL);
  const logs: LogEntry[] = [];
  const logger = new Logger((entry) => logs.push(entry));
  const app = createApp({ db, logger, rateLimit });
  return { app, db, logs };
}

describe('Repair Shop Quote Request API', () => {
  let ctx: TestContext;

  beforeEach(() => {
    ctx = createTestContext();
  });

  it('creates and fetches a quote while keeping contact out of responses and logs', async () => {
    const secretContact = 'alice.secret@repairshop.test';

    const createRes = await ctx.app.request('/api/v1/quotes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        item: 'MacBook Air M2',
        symptom: 'Trackpad click feels stuck on the left side.',
        contact: secretContact,
      }),
    });

    expect(createRes.status).toBe(201);
    const createdJson = (await createRes.json()) as {
      success: boolean;
      data: Record<string, unknown>;
      requestId: string;
    };

    expect(createdJson.success).toBe(true);
    expect(typeof createdJson.requestId).toBe('string');
    expect(createdJson.data.item).toBe('MacBook Air M2');
    expect(createdJson.data.symptom).toBe('Trackpad click feels stuck on the left side.');
    expect('contact' in createdJson.data).toBe(false);
    expect('idempotencyKey' in createdJson.data).toBe(false);
    expect('deletedAt' in createdJson.data).toBe(false);

    const quoteId = createdJson.data.id as string;
    const getRes = await ctx.app.request(`/api/v1/quotes/${quoteId}`);
    expect(getRes.status).toBe(200);

    const fetchedJson = (await getRes.json()) as {
      success: boolean;
      data: Record<string, unknown>;
    };
    expect(fetchedJson.success).toBe(true);
    expect(fetchedJson.data.id).toBe(quoteId);
    expect('contact' in fetchedJson.data).toBe(false);

    const serializedLogs = JSON.stringify(ctx.logs);
    expect(serializedLogs).not.toContain(secretContact);
    expect(ctx.logs.some((entry) => entry.event === 'quote_created')).toBe(true);
    expect(ctx.logs.some((entry) => entry.event === 'quote_fetched')).toBe(true);
  });

  it('validates input and keeps contact details out of validation error responses and failure logs', async () => {
    const secretContact = 'validation.failure@repairshop.test';

    const badBodyRes = await ctx.app.request('/api/v1/quotes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        item: '   ',
        symptom: 'Screen flickers',
        contact: secretContact,
      }),
    });

    expect(badBodyRes.status).toBe(400);
    const badBodyJson = (await badBodyRes.json()) as {
      success: boolean;
      error: { code: string; message: string; details?: Array<{ field?: string; code: string }> };
      requestId: string;
    };

    expect(badBodyJson.success).toBe(false);
    expect(badBodyJson.error.code).toBe('VALIDATION_ERROR');
    expect(badBodyJson.error.details?.[0]?.field).toBe('item');
    expect(JSON.stringify(badBodyJson)).not.toContain(secretContact);

    const shortContactRes = await ctx.app.request('/api/v1/quotes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        item: 'iPhone 15',
        symptom: 'Broken screen',
        contact: 'ab',
      }),
    });
    expect(shortContactRes.status).toBe(400);

    const badParamRes = await ctx.app.request('/api/v1/quotes/not-a-uuid');
    expect(badParamRes.status).toBe(400);

    const malformedJsonRes = await ctx.app.request('/api/v1/quotes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"item": "Phone",',
    });
    expect(malformedJsonRes.status).toBe(400);

    const serializedLogs = JSON.stringify(ctx.logs);
    expect(serializedLogs).not.toContain(secretContact);
    expect(ctx.logs.some((entry) => entry.event === 'validation_failed' && entry.level === 'warn')).toBe(
      true
    );
    expect(ctx.logs.some((entry) => entry.event === 'request_failed' && entry.level === 'warn')).toBe(
      true
    );
  });

  it('protects against duplicate submissions via content hash and Idempotency-Key', async () => {
    const payload = {
      item: 'PlayStation 5',
      symptom: 'HDMI port shows no signal on TV.',
      contact: '+1-555-0192',
    };

    const first = await ctx.app.request('/api/v1/quotes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    expect(first.status).toBe(201);

    const duplicateWithoutHeader = await ctx.app.request('/api/v1/quotes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    expect(duplicateWithoutHeader.status).toBe(409);
    const dupJson = (await duplicateWithoutHeader.json()) as {
      success: boolean;
      error: { code: string };
    };
    expect(dupJson.success).toBe(false);
    expect(dupJson.error.code).toBe('DUPLICATE_SUBMISSION');

    const keyedFirst = await ctx.app.request('/api/v1/quotes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'order-key-123',
      },
      body: JSON.stringify({
        item: 'Steam Deck OLED',
        symptom: 'Left bumper requires extra force to register.',
        contact: 'deck.owner@example.com',
      }),
    });
    expect(keyedFirst.status).toBe(201);
    const keyedFirstJson = (await keyedFirst.json()) as { data: { id: string } };

    const keyedReplay = await ctx.app.request('/api/v1/quotes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'order-key-123',
      },
      body: JSON.stringify({
        item: 'Steam Deck OLED',
        symptom: 'Left bumper requires extra force to register.',
        contact: 'deck.owner@example.com',
      }),
    });
    expect(keyedReplay.status).toBe(200);
    const keyedReplayJson = (await keyedReplay.json()) as { data: { id: string } };
    expect(keyedReplayJson.data.id).toBe(keyedFirstJson.data.id);

    const keyedConflict = await ctx.app.request('/api/v1/quotes', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'order-key-123',
      },
      body: JSON.stringify({
        item: 'Different Device',
        symptom: 'Different symptom',
        contact: 'deck.owner@example.com',
      }),
    });
    expect(keyedConflict.status).toBe(409);
    const conflictJson = (await keyedConflict.json()) as { error: { code: string } };
    expect(conflictJson.error.code).toBe('IDEMPOTENCY_CONFLICT');

    const serializedLogs = JSON.stringify(ctx.logs);
    expect(serializedLogs).not.toContain('+1-555-0192');
    expect(serializedLogs).not.toContain('deck.owner@example.com');
  });

  it('supports list, patch update, and soft delete CRUD operations', async () => {
    const items = ['Pixel 9', 'ThinkPad X1', 'Xbox Series X'];
    const createdIds: string[] = [];

    for (const [idx, item] of items.entries()) {
      const res = await ctx.app.request('/api/v1/quotes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          item,
          symptom: `Diagnostic issue #${idx + 1}`,
          contact: `owner${idx + 1}@example.com`,
        }),
      });
      const json = (await res.json()) as { data: { id: string } };
      createdIds.push(json.data.id);
    }

    const listRes = await ctx.app.request('/api/v1/quotes?limit=2&offset=0');
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as {
      success: boolean;
      data: Array<Record<string, unknown>>;
      meta: { total: number; limit: number; offset: number };
    };
    expect(listJson.success).toBe(true);
    expect(listJson.data).toHaveLength(2);
    expect(listJson.meta).toEqual({ total: 3, limit: 2, offset: 0 });
    for (const quote of listJson.data) {
      expect('contact' in quote).toBe(false);
    }

    const targetId = createdIds[0];
    const patchRes = await ctx.app.request(`/api/v1/quotes/${targetId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        symptom: 'Updated symptom: speaker crackles at high volume.',
        contact: 'new.secret@example.com',
      }),
    });
    expect(patchRes.status).toBe(200);
    const patchJson = (await patchRes.json()) as { data: Record<string, unknown> };
    expect(patchJson.data.symptom).toBe('Updated symptom: speaker crackles at high volume.');
    expect('contact' in patchJson.data).toBe(false);

    const emptyPatchRes = await ctx.app.request(`/api/v1/quotes/${targetId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(emptyPatchRes.status).toBe(400);

    const deleteRes = await ctx.app.request(`/api/v1/quotes/${targetId}`, {
      method: 'DELETE',
    });
    expect(deleteRes.status).toBe(200);
    const deleteJson = (await deleteRes.json()) as {
      data: { id: string; deleted: boolean; deletedAt: string };
    };
    expect(deleteJson.data.id).toBe(targetId);
    expect(deleteJson.data.deleted).toBe(true);

    const afterDeleteGet = await ctx.app.request(`/api/v1/quotes/${targetId}`);
    expect(afterDeleteGet.status).toBe(404);

    const afterDeletePatch = await ctx.app.request(`/api/v1/quotes/${targetId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item: 'Updated' }),
    });
    expect(afterDeletePatch.status).toBe(404);

    expect(JSON.stringify(ctx.logs)).not.toContain('new.secret@example.com');
  });

  it('serves OpenAPI 3.1 spec, Swagger UI, health check, and redacted 500 error logs', async () => {
    const healthRes = await ctx.app.request('/health');
    expect(healthRes.status).toBe(200);
    const healthJson = (await healthRes.json()) as {
      success: boolean;
      data: { status: string };
    };
    expect(healthJson.success).toBe(true);
    expect(healthJson.data.status).toBe('ok');

    const openApiRes = await ctx.app.request('/openapi.json');
    expect(openApiRes.status).toBe(200);
    const spec = (await openApiRes.json()) as {
      openapi: string;
      paths: Record<string, unknown>;
      components: { schemas: Record<string, unknown> };
    };
    expect(spec.openapi).toBe('3.1.0');
    expect(spec.paths['/api/v1/quotes']).toBeDefined();
    expect(spec.paths['/api/v1/quotes/{id}']).toBeDefined();
    const quotesPostResponses = (
      spec.paths['/api/v1/quotes'] as { post: { responses: Record<string, unknown> } }
    ).post.responses;
    expect(quotesPostResponses['429']).toBeDefined();
    expect(spec.components.schemas.CreateQuoteBody).toBeDefined();
    expect(spec.components.schemas.PublicQuote).toBeDefined();
    expect(spec.components.schemas.ErrorResponse).toBeDefined();

    const docsRes = await ctx.app.request('/docs');
    expect(docsRes.status).toBe(200);
    const docsHtml = await docsRes.text();
    expect(docsHtml).toContain('/openapi.json');
    expect(docsHtml).toContain('tryItOutEnabled');
    expect(docsHtml).toContain('displayRequestDuration');

    // Verify unexpected database error triggers sanitized 500 OpenAPI response and failure log
    ctx.db.$client.close();
    const brokenRes = await ctx.app.request('/api/v1/quotes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        item: 'Camera Lens',
        symptom: 'Autofocus motor grinds.',
        contact: 'crash.secret@example.com',
      }),
    });
    expect(brokenRes.status).toBe(500);
    const brokenJson = (await brokenRes.json()) as {
      success: boolean;
      error: { code: string };
    };
    expect(brokenJson.success).toBe(false);
    expect(brokenJson.error.code).toBe('INTERNAL_SERVER_ERROR');

    const serializedLogs = JSON.stringify(ctx.logs);
    expect(serializedLogs).not.toContain('crash.secret@example.com');
    expect(ctx.logs.some((entry) => entry.event === 'unhandled_error' && entry.level === 'error')).toBe(
      true
    );
  });

  it('throttles excessive /api/v1 requests per client, resets after window, and keeps /health unthrottled', async () => {
    let currentTime = 1_700_000_000_000;
    const throttledCtx = createTestContext({
      windowMs: 10_000,
      maxRequests: 2,
      now: () => currentTime,
    });

    const clientAHeaders = { 'X-Forwarded-For': '203.0.113.10' };
    const clientBHeaders = { 'X-Forwarded-For': '203.0.113.20' };

    const res1 = await throttledCtx.app.request('/api/v1/quotes', {
      headers: clientAHeaders,
    });
    expect(res1.status).toBe(200);
    expect(res1.headers.get('X-RateLimit-Limit')).toBe('2');
    expect(res1.headers.get('X-RateLimit-Remaining')).toBe('1');
    expect(res1.headers.get('X-RateLimit-Reset')).toBe('1700000010');

    const res2 = await throttledCtx.app.request('/api/v1/quotes', {
      headers: clientAHeaders,
    });
    expect(res2.status).toBe(200);
    expect(res2.headers.get('X-RateLimit-Remaining')).toBe('0');

    const throttledSecretContact = 'throttled.user@example.com';
    const res3 = await throttledCtx.app.request('/api/v1/quotes', {
      method: 'POST',
      headers: {
        ...clientAHeaders,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        item: 'Nintendo Switch',
        symptom: 'Joy-Con drift',
        contact: throttledSecretContact,
      }),
    });
    expect(res3.status).toBe(429);
    expect(res3.headers.get('X-RateLimit-Limit')).toBe('2');
    expect(res3.headers.get('X-RateLimit-Remaining')).toBe('0');
    expect(res3.headers.get('Retry-After')).toBe('10');

    const res3Json = (await res3.json()) as {
      success: boolean;
      error: { code: string; message: string };
      requestId: string;
    };
    expect(res3Json.success).toBe(false);
    expect(res3Json.error.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(typeof res3Json.requestId).toBe('string');

    // Different client maintains an independent quota
    const clientBRes = await throttledCtx.app.request('/api/v1/quotes', {
      headers: clientBHeaders,
    });
    expect(clientBRes.status).toBe(200);
    expect(clientBRes.headers.get('X-RateLimit-Remaining')).toBe('1');

    // System endpoints are not throttled
    const healthRes = await throttledCtx.app.request('/health', {
      headers: clientAHeaders,
    });
    expect(healthRes.status).toBe(200);

    // Advance clock past the 10s window and verify Client A quota resets
    currentTime += 10_000;
    const afterResetRes = await throttledCtx.app.request('/api/v1/quotes', {
      headers: clientAHeaders,
    });
    expect(afterResetRes.status).toBe(200);
    expect(afterResetRes.headers.get('X-RateLimit-Remaining')).toBe('1');

    const serializedLogs = JSON.stringify(throttledCtx.logs);
    expect(serializedLogs).not.toContain(throttledSecretContact);
    expect(
      throttledCtx.logs.some(
        (entry) => entry.event === 'rate_limit_exceeded' && entry.level === 'warn'
      )
    ).toBe(true);
    expect(
      throttledCtx.logs.some(
        (entry) =>
          entry.event === 'request_failed' && entry.level === 'warn' && entry.status === 429
      )
    ).toBe(true);
  });

  it('idempotently seeds fixture quotes and serves only active seeded records without contact', async () => {
    const firstInserted = seedQuotes(ctx.db);
    expect(firstInserted).toBe(SEED_QUOTES.length);

    const secondInserted = seedQuotes(ctx.db);
    expect(secondInserted).toBe(0);

    const listRes = await ctx.app.request('/api/v1/quotes');
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as {
      success: boolean;
      data: Array<Record<string, unknown>>;
      meta: { total: number };
    };
    expect(listJson.success).toBe(true);
    expect(listJson.meta.total).toBe(5);
    expect(listJson.data).toHaveLength(5);
    for (const quote of listJson.data) {
      expect('contact' in quote).toBe(false);
    }
  });
});
