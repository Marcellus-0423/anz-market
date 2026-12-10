CREATE TABLE `gift_cards` (
	`id` text PRIMARY KEY NOT NULL,
	`customer_id` text NOT NULL,
	`demo` integer NOT NULL,
	`request_id` text NOT NULL,
	`face_value` integer NOT NULL,
	`issued_at` integer,
	`issued_by` text,
	`issue_request` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `gift_purchase_request` ON `gift_cards` (`customer_id`,`demo`,`request_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `gift_pending_purchase` ON `gift_cards` (`customer_id`,`demo`,`face_value`) WHERE "gift_cards"."issued_at" is null;--> statement-breakpoint
CREATE INDEX `gift_cards_by_owner` ON `gift_cards` (`customer_id`,`demo`,`issued_at`);--> statement-breakpoint
CREATE TABLE `gift_card_payments` (
	`code` text PRIMARY KEY NOT NULL,
	`card_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	`paid_at` integer,
	`paid_by` text,
	`payment_request` text,
	`bill_total` integer,
	`amount` integer,
	`balance_after` integer,
	FOREIGN KEY (`card_id`) REFERENCES `gift_cards`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `gift_payments_by_card` ON `gift_card_payments` (`card_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `gift_open_payment` ON `gift_card_payments` (`card_id`) WHERE "gift_card_payments"."paid_at" is null;