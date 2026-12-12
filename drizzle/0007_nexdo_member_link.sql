ALTER TABLE `member_profiles` ADD `seller_customer_id` text;--> statement-breakpoint
CREATE UNIQUE INDEX `member_seller_customer` ON `member_profiles` (`seller_customer_id`,`demo`);