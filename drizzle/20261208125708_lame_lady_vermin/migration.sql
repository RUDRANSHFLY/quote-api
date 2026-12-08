CREATE TABLE `quotes` (
	`id` text PRIMARY KEY,
	`item` text NOT NULL,
	`symptom` text NOT NULL,
	`contact` text NOT NULL,
	`idempotency_key` text NOT NULL UNIQUE,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	CONSTRAINT "item_len" CHECK(length("item") between 1 and 255),
	CONSTRAINT "symptom_len" CHECK(length("symptom") between 1 and 1000),
	CONSTRAINT "contact_len" CHECK(length("contact") between 5 and 255)
);
