CREATE TABLE `elephant_lines` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`context` varchar(24) NOT NULL,
	`lang` varchar(8) NOT NULL,
	`text` varchar(140) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `elephant_lines_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `events` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`install_id` varchar(40) NOT NULL,
	`user_id` bigint unsigned,
	`name` varchar(48) NOT NULL,
	`props` json,
	`pair_key` varchar(32),
	`client_ts` timestamp NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ghost_attempts` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`ghost_id` bigint unsigned NOT NULL,
	`guest_name` varchar(80) NOT NULL,
	`guest_install_id` varchar(40) NOT NULL,
	`guest_user_id` bigint unsigned,
	`pairs` int NOT NULL,
	`won` boolean NOT NULL,
	`duration_ms` int NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ghost_attempts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `ghost_runs` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`code` varchar(10) NOT NULL,
	`creator_name` varchar(80) NOT NULL,
	`creator_install_id` varchar(40) NOT NULL,
	`creator_user_id` bigint unsigned,
	`level` int NOT NULL,
	`seed` bigint NOT NULL,
	`pairs` int NOT NULL,
	`creator_pairs` int NOT NULL,
	`timeline` json NOT NULL,
	`duration_ms` int NOT NULL,
	`native_lang` varchar(8) NOT NULL,
	`target_lang` varchar(8) NOT NULL,
	`plays` int NOT NULL DEFAULT 0,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	`expires_at` timestamp NOT NULL,
	CONSTRAINT `ghost_runs_id` PRIMARY KEY(`id`),
	CONSTRAINT `ghost_runs_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `progress` (
	`user_id` bigint unsigned NOT NULL,
	`pair_key` varchar(32) NOT NULL,
	`data` json NOT NULL,
	`updated_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `progress_user_id_pair_key_pk` PRIMARY KEY(`user_id`,`pair_key`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`token` varchar(64) NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`expires_at` timestamp NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sessions_token` PRIMARY KEY(`token`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`email` varchar(255) NOT NULL,
	`password_hash` varchar(255) NOT NULL,
	`name` varchar(80) NOT NULL,
	`created_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
ALTER TABLE `events` ADD CONSTRAINT `events_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ghost_attempts` ADD CONSTRAINT `ghost_attempts_ghost_id_ghost_runs_id_fk` FOREIGN KEY (`ghost_id`) REFERENCES `ghost_runs`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ghost_attempts` ADD CONSTRAINT `ghost_attempts_guest_user_id_users_id_fk` FOREIGN KEY (`guest_user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `ghost_runs` ADD CONSTRAINT `ghost_runs_creator_user_id_users_id_fk` FOREIGN KEY (`creator_user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `progress` ADD CONSTRAINT `progress_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_elephant_ctx_lang` ON `elephant_lines` (`context`,`lang`);--> statement-breakpoint
CREATE INDEX `idx_events_name_ts` ON `events` (`name`,`created_at`);--> statement-breakpoint
CREATE INDEX `idx_attempt_ghost` ON `ghost_attempts` (`ghost_id`);--> statement-breakpoint
CREATE INDEX `idx_ghost_expires` ON `ghost_runs` (`expires_at`);