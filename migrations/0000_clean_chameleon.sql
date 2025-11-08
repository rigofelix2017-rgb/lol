CREATE TABLE "accounts" (
	"id" varchar(50) PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wallet_address" varchar(42) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "accounts_wallet_address_unique" UNIQUE("wallet_address")
);
--> statement-breakpoint
CREATE TABLE "admin_nonces" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"admin_address" varchar(42) NOT NULL,
	"nonce" varchar(50) NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "admin_nonces_admin_address_nonce_unique" UNIQUE("admin_address","nonce")
);
--> statement-breakpoint
CREATE TABLE "chat_messages" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"player_id" varchar(50) NOT NULL,
	"wallet_address" varchar(42),
	"account_id" varchar(50),
	"display_name" varchar(100) NOT NULL,
	"message" text NOT NULL,
	"timestamp" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "furniture_catalog" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"name" varchar(100) NOT NULL,
	"category" varchar(50) NOT NULL,
	"xp_cost" integer NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"color" varchar(20) NOT NULL,
	"is_interactive" boolean DEFAULT false NOT NULL,
	"interaction_type" varchar(30),
	"description" text,
	"sprite_data" jsonb
);
--> statement-breakpoint
CREATE TABLE "furniture_inventory" (
	"id" varchar(50) PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" varchar(50) NOT NULL,
	"furniture_id" varchar(50) NOT NULL,
	"quantity" integer DEFAULT 0 NOT NULL,
	"purchased_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "furniture_inventory_account_id_furniture_id_unique" UNIQUE("account_id","furniture_id")
);
--> statement-breakpoint
CREATE TABLE "house_guestbook" (
	"id" varchar(50) PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"house_id" varchar(50) NOT NULL,
	"visitor_account_id" varchar(50) NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "house_layouts" (
	"id" varchar(50) PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"house_id" varchar(50) NOT NULL,
	"furniture_id" varchar(50) NOT NULL,
	"x" integer NOT NULL,
	"y" integer NOT NULL,
	"rotation" integer DEFAULT 0 NOT NULL,
	"z_index" integer DEFAULT 0 NOT NULL,
	"placed_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "houses" (
	"id" varchar(50) PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" varchar(50) NOT NULL,
	"house_slot" integer,
	"theme" varchar(50) DEFAULT 'default' NOT NULL,
	"privacy" varchar(20) DEFAULT 'public' NOT NULL,
	"floor_type" varchar(50) DEFAULT 'wood_planks',
	"wallpaper_type" varchar(50) DEFAULT 'white_paint',
	"created_at" timestamp DEFAULT now() NOT NULL,
	"last_updated" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "houses_account_id_unique" UNIQUE("account_id"),
	CONSTRAINT "houses_house_slot_unique" UNIQUE("house_slot")
);
--> statement-breakpoint
CREATE TABLE "inventory_items" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"wallet_address" varchar(42) NOT NULL,
	"account_id" varchar(50),
	"item_type" varchar(20) NOT NULL,
	"item_id" varchar(100) NOT NULL,
	"quantity" integer DEFAULT 0 NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jukebox_history" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"youtube_id" varchar(20) NOT NULL,
	"title" varchar(200) NOT NULL,
	"artist" varchar(100) NOT NULL,
	"duration" integer NOT NULL,
	"payer_address" varchar(42) NOT NULL,
	"payer_account_id" varchar(50),
	"transaction_hash" varchar(66) NOT NULL,
	"price" varchar(20) NOT NULL,
	"played_at" timestamp NOT NULL,
	"skipped" boolean DEFAULT false NOT NULL,
	"skip_votes" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jukebox_queue" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"youtube_id" varchar(20) NOT NULL,
	"title" varchar(200) NOT NULL,
	"artist" varchar(100) NOT NULL,
	"duration" integer NOT NULL,
	"thumbnail_url" text NOT NULL,
	"payer_address" varchar(42) NOT NULL,
	"payer_account_id" varchar(50),
	"transaction_hash" varchar(66) NOT NULL,
	"price" varchar(20) NOT NULL,
	"queue_position" integer NOT NULL,
	"played_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	CONSTRAINT "jukebox_queue_transaction_hash_unique" UNIQUE("transaction_hash")
);
--> statement-breakpoint
CREATE TABLE "jukebox_settings" (
	"id" varchar(10) PRIMARY KEY DEFAULT 'settings' NOT NULL,
	"max_queue_length" integer DEFAULT 10 NOT NULL,
	"skip_votes_required" integer DEFAULT 3 NOT NULL,
	"max_song_duration" integer DEFAULT 600 NOT NULL,
	"is_enabled" boolean DEFAULT true NOT NULL,
	"current_song_id" varchar(50),
	"last_updated" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "player_sessions" (
	"session_id" varchar(50) PRIMARY KEY NOT NULL,
	"wallet_address" varchar(42) NOT NULL,
	"signature" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"last_active" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "players" (
	"id" varchar(50) PRIMARY KEY NOT NULL,
	"wallet_address" varchar(42),
	"account_id" varchar(50),
	"signature" text,
	"display_name" varchar(100) NOT NULL,
	"position_x" real DEFAULT 1200 NOT NULL,
	"position_y" real DEFAULT 1200 NOT NULL,
	"color" varchar(7) NOT NULL,
	"connected" boolean DEFAULT false NOT NULL,
	"is_guest" boolean DEFAULT true NOT NULL,
	"last_active" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portal_usage_logs" (
	"id" varchar(50) PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"portal_id" varchar(50) NOT NULL,
	"account_id" varchar(50) NOT NULL,
	"timestamp" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portals" (
	"id" varchar(50) PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(100) NOT NULL,
	"type" varchar(20) NOT NULL,
	"target_url" text NOT NULL,
	"description" text,
	"position_x" real NOT NULL,
	"position_y" real NOT NULL,
	"orientation" real DEFAULT 0 NOT NULL,
	"visual_theme" varchar(50) DEFAULT 'default' NOT NULL,
	"particle_color" varchar(20) DEFAULT '#00ffff' NOT NULL,
	"glow_color" varchar(20) DEFAULT '#00ffff' NOT NULL,
	"interaction_radius" real DEFAULT 50 NOT NULL,
	"requires_confirmation" boolean DEFAULT true NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"usage_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"last_used" timestamp
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"player_id" varchar(50) PRIMARY KEY NOT NULL,
	"wallet_address" varchar(42),
	"account_id" varchar(50),
	"last_message" timestamp,
	"message_count" integer DEFAULT 0 NOT NULL,
	"last_auth" timestamp,
	"auth_count" integer DEFAULT 0 NOT NULL,
	"last_reset" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "xp_totals" (
	"account_id" varchar(50) PRIMARY KEY NOT NULL,
	"total" integer DEFAULT 0 NOT NULL,
	"last_updated" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "furniture_inventory" ADD CONSTRAINT "furniture_inventory_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "furniture_inventory" ADD CONSTRAINT "furniture_inventory_furniture_id_furniture_catalog_id_fk" FOREIGN KEY ("furniture_id") REFERENCES "public"."furniture_catalog"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "house_guestbook" ADD CONSTRAINT "house_guestbook_house_id_houses_id_fk" FOREIGN KEY ("house_id") REFERENCES "public"."houses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "house_guestbook" ADD CONSTRAINT "house_guestbook_visitor_account_id_accounts_id_fk" FOREIGN KEY ("visitor_account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "house_layouts" ADD CONSTRAINT "house_layouts_house_id_houses_id_fk" FOREIGN KEY ("house_id") REFERENCES "public"."houses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "house_layouts" ADD CONSTRAINT "house_layouts_furniture_id_furniture_catalog_id_fk" FOREIGN KEY ("furniture_id") REFERENCES "public"."furniture_catalog"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "houses" ADD CONSTRAINT "houses_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inventory_items" ADD CONSTRAINT "inventory_items_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jukebox_history" ADD CONSTRAINT "jukebox_history_payer_account_id_accounts_id_fk" FOREIGN KEY ("payer_account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jukebox_queue" ADD CONSTRAINT "jukebox_queue_payer_account_id_accounts_id_fk" FOREIGN KEY ("payer_account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "players" ADD CONSTRAINT "players_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_usage_logs" ADD CONSTRAINT "portal_usage_logs_portal_id_portals_id_fk" FOREIGN KEY ("portal_id") REFERENCES "public"."portals"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portal_usage_logs" ADD CONSTRAINT "portal_usage_logs_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rate_limits" ADD CONSTRAINT "rate_limits_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "xp_totals" ADD CONSTRAINT "xp_totals_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;