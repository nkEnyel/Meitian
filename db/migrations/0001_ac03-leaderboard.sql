CREATE TABLE `leaderboard_scores` (
	`user_id` bigint unsigned NOT NULL,
	`target_lang` varchar(8) NOT NULL,
	`score` int NOT NULL DEFAULT 0,
	`max_level` int NOT NULL DEFAULT 0,
	`mastered_words` int NOT NULL DEFAULT 0,
	`stars` int NOT NULL DEFAULT 0,
	`skill` int NOT NULL DEFAULT 0,
	`avatar` varchar(40) NOT NULL DEFAULT 'default',
	`achieved_at` timestamp NOT NULL DEFAULT (now()),
	`computed_at` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `leaderboard_scores_user_id_target_lang_pk` PRIMARY KEY(`user_id`,`target_lang`)
);
--> statement-breakpoint
ALTER TABLE `users` ADD `birth_year` int;--> statement-breakpoint
ALTER TABLE `users` ADD `hide_from_ranking` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `leaderboard_scores` ADD CONSTRAINT `leaderboard_scores_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `idx_lb_lang_score` ON `leaderboard_scores` (`target_lang`,`score`);