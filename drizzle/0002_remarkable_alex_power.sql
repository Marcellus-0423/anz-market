CREATE TABLE `member_cards` (
	`customer_id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `member_card_code` ON `member_cards` (`code`);