CREATE TABLE `games` (
	`id` text PRIMARY KEY NOT NULL,
	`world_id` text,
	`title` text NOT NULL,
	`player_name` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`initial_state` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`world_id`) REFERENCES `worlds`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `games_world_idx` ON `games` (`world_id`);--> statement-breakpoint
CREATE TABLE `settings` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `turns` (
	`id` text PRIMARY KEY NOT NULL,
	`game_id` text NOT NULL,
	`turn_number` integer NOT NULL,
	`player_action` text NOT NULL,
	`guidance` text DEFAULT '' NOT NULL,
	`evaluation` text DEFAULT '' NOT NULL,
	`where_when` text DEFAULT '' NOT NULL,
	`outcome` text NOT NULL,
	`secret_info` text DEFAULT '' NOT NULL,
	`scripted_text` text DEFAULT '' NOT NULL,
	`options` text NOT NULL,
	`tracked_changes` text NOT NULL,
	`fired_triggers` text NOT NULL,
	`state_after` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`game_id`) REFERENCES `games`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `turns_game_idx` ON `turns` (`game_id`,`turn_number`);--> statement-breakpoint
CREATE TABLE `worlds` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`data` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
