import { sql } from 'drizzle-orm';
import {
    check,
    sqliteTable,
    text,
} from 'drizzle-orm/sqlite-core';


export const quotes = sqliteTable('quotes', {
    id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
    item: text('item').notNull(),
    symptom: text('symptom').notNull(),
    contact: text('contact').notNull(),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    createdAt: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
    updatedAt: text('updated_at').notNull().$defaultFn(() => new Date().toISOString()),
    deletedAt: text('deleted_at'),
},(table) => [
    check('item_len',sql`length(${table.item}) between 1 and 255`),
    check('symptom_len',sql`length(${table.symptom}) between 1 and 1000`),
    check('contact_len',sql`length(${table.contact}) between 5 and 255`),
]);