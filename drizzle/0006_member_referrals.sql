CREATE TABLE `referral_codes` (
	`customer_id` text NOT NULL,
	`demo` integer NOT NULL,
	`code` text NOT NULL,
	PRIMARY KEY(`customer_id`, `demo`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `referral_code_unique` ON `referral_codes` (`code`);--> statement-breakpoint
CREATE TABLE `referral_credits` (
	`id` integer PRIMARY KEY NOT NULL,
	`invitee_id` text NOT NULL,
	`referrer_id` text NOT NULL,
	`demo` integer NOT NULL,
	`points` integer NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `referral_once_per_member` ON `referral_credits` (`invitee_id`,`demo`);--> statement-breakpoint
CREATE INDEX `referrals_by_referrer` ON `referral_credits` (`referrer_id`,`demo`,`created_at`);