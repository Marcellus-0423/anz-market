CREATE TABLE `buckme_budgets` (
	`customer_id` text NOT NULL,
	`demo` integer NOT NULL,
	`month` text NOT NULL,
	`amount` integer NOT NULL,
	PRIMARY KEY(`customer_id`, `demo`, `month`)
);
--> statement-breakpoint
CREATE TABLE `buckme_expenses` (
	`customer_id` text NOT NULL,
	`demo` integer NOT NULL,
	`id` text NOT NULL,
	`name` text NOT NULL,
	`amount` integer NOT NULL,
	`spent_at` text NOT NULL,
	`revision` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`customer_id`, `demo`, `id`)
);
--> statement-breakpoint
CREATE INDEX `buckme_expenses_by_date` ON `buckme_expenses` (`customer_id`,`demo`,`spent_at`,`id`);--> statement-breakpoint
CREATE TABLE `buckme_goals` (
	`customer_id` text NOT NULL,
	`demo` integer NOT NULL,
	`id` text NOT NULL,
	`name` text NOT NULL,
	`target` integer NOT NULL,
	`saved` integer NOT NULL,
	`target_date` text,
	`revision` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	PRIMARY KEY(`customer_id`, `demo`, `id`)
);
