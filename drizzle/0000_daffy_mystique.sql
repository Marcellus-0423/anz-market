CREATE TABLE `offer_activity` (
	`customer_id` text NOT NULL,
	`demo` integer NOT NULL,
	`code` text NOT NULL,
	`kind` text NOT NULL,
	PRIMARY KEY(`customer_id`, `demo`, `code`, `kind`)
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` text PRIMARY KEY NOT NULL,
	`customer_id` text NOT NULL,
	`request_id` text NOT NULL,
	`demo` integer NOT NULL,
	`status` text NOT NULL,
	`delivery` text NOT NULL,
	`contact` text NOT NULL,
	`quote` text NOT NULL,
	`points_earned` integer NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `order_request` ON `orders` (`customer_id`,`demo`,`request_id`);--> statement-breakpoint
CREATE INDEX `orders_by_customer` ON `orders` (`customer_id`,`demo`,`created_at`);--> statement-breakpoint
CREATE INDEX `orders_by_mode` ON `orders` (`demo`,`created_at`);