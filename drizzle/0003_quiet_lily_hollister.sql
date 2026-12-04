CREATE TABLE `member_profiles` (
	`customer_id` text NOT NULL,
	`demo` integer NOT NULL,
	`name` text NOT NULL,
	`phone` text NOT NULL,
	`email` text NOT NULL,
	`birthday_day` integer,
	`birthday_month` integer,
	PRIMARY KEY(`customer_id`, `demo`)
);
