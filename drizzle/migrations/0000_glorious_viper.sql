CREATE TABLE `infra_checks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`check_key` text NOT NULL,
	`status` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
