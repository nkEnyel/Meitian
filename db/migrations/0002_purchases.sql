CREATE TABLE `purchases` (
	`id` serial AUTO_INCREMENT NOT NULL,
	`user_id` bigint unsigned NOT NULL,
	`product_id` varchar(64) NOT NULL,
	`purchase_token` varchar(512) NOT NULL,
	`platform` enum('android','ios','web') NOT NULL,
	`grant_kind` enum('coins','noads') NOT NULL,
	`grant_amount` int NOT NULL DEFAULT 0,
	`verified_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `purchases_id` PRIMARY KEY(`id`),
	CONSTRAINT `uq_purchase_token` UNIQUE(`purchase_token`)
);
--> statement-breakpoint
ALTER TABLE `purchases` ADD CONSTRAINT `purchases_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_purchases_user` ON `purchases` (`user_id`);