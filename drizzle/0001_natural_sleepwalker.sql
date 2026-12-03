CREATE TABLE `push_campaigns` (
	`code` text PRIMARY KEY NOT NULL,
	`created_at` integer NOT NULL,
	`cursor` text DEFAULT '' NOT NULL,
	`delivered` integer DEFAULT 0 NOT NULL,
	`failed` integer DEFAULT 0 NOT NULL,
	`done` integer DEFAULT false NOT NULL,
	`busy_until` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `push_devices` (
	`endpoint` text PRIMARY KEY NOT NULL,
	`customer_id` text NOT NULL,
	`p256dh` text NOT NULL,
	`auth` text NOT NULL,
	`order_updates` integer NOT NULL,
	`offers` integer NOT NULL,
	`created_at` integer NOT NULL,
	`last_test_at` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `push_devices_customer` ON `push_devices` (`customer_id`,`order_updates`);--> statement-breakpoint
CREATE INDEX `push_devices_offers` ON `push_devices` (`offers`,`endpoint`);