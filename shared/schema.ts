import { z } from "zod";
import { pgTable, varchar, text, integer, real, boolean, timestamp, jsonb, uuid, unique } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { WORLD, CHAT, DB_FIELD_LENGTHS } from "./constants";

// Simplified for Coinbase embedded wallet - no wallet type differentiation needed

export interface Player {
  id: string; // accountId (UUID) - unified identifier
  walletAddress: string; // Always present - Coinbase embedded wallet
  displayName: string;
  position: { x: number; y: number };
  color: string;
  connected: boolean;
  lastActive: number;
}

export interface ChatMessage {
  id: string;
  playerId: string; // accountId (UUID)
  walletAddress: string; // Always present
  displayName: string;
  message: string;
  timestamp: number;
}

export interface JukeboxSong {
  id: string;
  youtubeId: string;
  title: string;
  artist: string;
  duration: number;
  thumbnailUrl: string;
  payerAddress: string;
  transactionHash: string;
  price: string;
  queuePosition: number;
  playedAt: number | null;
  createdAt: number;
  status: 'pending' | 'playing' | 'completed' | 'skipped';
}

export interface InventoryItem {
  id: string;
  walletAddress: string;
  itemType: 'xp' | 'collectible' | 'achievement' | 'badge' | 'resource';
  itemId: string;
  quantity: number;
  metadata: any;
  createdAt: number;
}

export interface PlayerSession {
  sessionId: string;
  walletAddress: string;
  signature: string; // Coinbase wallet signature
  createdAt: number;
  lastActive: number;
  expiresAt: number;
}

export interface ClientMessage {
  type: 'connect_account' | 'move' | 'chat' | 'proximity_chat' | 'heartbeat' | 'ring_blast';
  data: {
    playerId?: string; // accountId (UUID)
    walletAddress?: string; // Always present for connect_account - Coinbase wallet
    signature?: string; // Coinbase wallet signature
    message?: string;
    position?: { x: number; y: number };
    nonce?: string; // Server-issued nonce for authentication
  };
}

// Server message data interfaces
export interface AccountInitializedData {
  player: Player;
  players: Player[];
  chatHistory: ChatMessage[];
}


export interface UserJoinedData {
  player: Player;
}

export interface UserLeftData {
  playerId: string;
}

export interface UserMovedData {
  playerId: string;
  position: { x: number; y: number };
}

export interface ChatMessageData {
  message: ChatMessage;
}

export interface ProximityChatMessageData {
  message: ChatMessage;
  nearbyPlayers: string[]; // Player IDs of players who can see this
}

export interface ProximityUpdateData {
  nearbyPlayers: string[]; // Player IDs of nearby players
}

export interface HeartbeatData {
  timestamp: number;
}

export interface RingBlastMessageData {
  playerId: string;
  position: { x: number; y: number };
}

export interface JukeboxSongPurchasedData {
  song: JukeboxSong;
  queueLength: number;
  estimatedWaitTime: number;
}

export interface JukeboxSongStartedData {
  song: JukeboxSong;
  startTime: number;
  serverTime: number;
}

export interface JukeboxSongEndedData {
  songId: string;
  nextSong: JukeboxSong | null;
}

export interface JukeboxQueueUpdatedData {
  queue: JukeboxSong[];
  currentSong: JukeboxSong | null;
}

export interface JukeboxSkipVoteData {
  songId: string;
  votes: number;
  required: number;
  voters: string[];
}

export interface ErrorData {
  code: string;
  message: string;
}

// Strongly typed server message union - simplified for Coinbase wallet
export type ServerMessage =
  | { type: 'account_initialized'; data: AccountInitializedData }
  | { type: 'user_joined'; data: UserJoinedData }
  | { type: 'user_left'; data: UserLeftData }
  | { type: 'user_moved'; data: UserMovedData }
  | { type: 'chat_message'; data: ChatMessageData }
  | { type: 'proximity_chat_message'; data: ProximityChatMessageData }
  | { type: 'proximity_update'; data: ProximityUpdateData }
  | { type: 'heartbeat'; data: HeartbeatData }
  | { type: 'ring_blast'; data: RingBlastMessageData }
  | { type: 'jukebox_song_purchased'; data: JukeboxSongPurchasedData }
  | { type: 'jukebox_song_started'; data: JukeboxSongStartedData }
  | { type: 'jukebox_song_ended'; data: JukeboxSongEndedData }
  | { type: 'jukebox_queue_updated'; data: JukeboxQueueUpdatedData }
  | { type: 'jukebox_skip_vote'; data: JukeboxSkipVoteData }
  | { type: 'error'; data: ErrorData };

export const connectAccountSchema = z.object({
  walletAddress: z.string().regex(/^0x[a-zA-Z0-9]{40}$/), // Allow dev wallets (0xDEV...)
  signature: z.string(), // Coinbase wallet signature
  nonce: z.string(),
  displayName: z.string().optional(),
});

export const moveSchema = z.object({
  x: z.number().min(WORLD.MIN_X).max(WORLD.MAX_X),
  y: z.number().min(WORLD.MIN_Y).max(WORLD.MAX_Y),
});

export const chatSchema = z.object({
  message: z.string().min(1).max(CHAT.MAX_MESSAGE_LENGTH),
});

export const ringBlastSchema = z.object({
  x: z.number().min(WORLD.MIN_X).max(WORLD.MAX_X),
  y: z.number().min(WORLD.MIN_Y).max(WORLD.MAX_Y),
});

export type ConnectAccountData = z.infer<typeof connectAccountSchema>;
export type MoveData = z.infer<typeof moveSchema>;
export type ChatData = z.infer<typeof chatSchema>;
export type RingBlastData = z.infer<typeof ringBlastSchema>;

// Drizzle table definitions
export const players = pgTable("players", {
  id: varchar("id", { length: DB_FIELD_LENGTHS.UUID }).primaryKey(), // Either guestId or walletAddress
  walletAddress: varchar("wallet_address", { length: DB_FIELD_LENGTHS.WALLET_ADDRESS }), // Optional
  accountId: varchar("account_id", { length: DB_FIELD_LENGTHS.UUID }).references(() => accounts.id), // nullable during migration
  signature: text("signature"), // Optional
  displayName: varchar("display_name", { length: DB_FIELD_LENGTHS.DISPLAY_NAME_MAX }).notNull(),
  positionX: real("position_x").notNull().default(WORLD.SPAWN_X),
  positionY: real("position_y").notNull().default(WORLD.SPAWN_Y),
  color: varchar("color", { length: DB_FIELD_LENGTHS.COLOR_HEX }).notNull(),
  connected: boolean("connected").notNull().default(false),
  isGuest: boolean("is_guest").notNull().default(true),
  lastActive: timestamp("last_active").notNull().defaultNow(),
});

export const chatMessages = pgTable("chat_messages", {
  id: varchar("id", { length: DB_FIELD_LENGTHS.UUID }).primaryKey(),
  playerId: varchar("player_id", { length: DB_FIELD_LENGTHS.UUID }).notNull(), // Either guestId or walletAddress
  walletAddress: varchar("wallet_address", { length: DB_FIELD_LENGTHS.WALLET_ADDRESS }), // Optional
  accountId: varchar("account_id", { length: DB_FIELD_LENGTHS.UUID }).references(() => accounts.id), // nullable during migration
  displayName: varchar("display_name", { length: DB_FIELD_LENGTHS.DISPLAY_NAME_MAX }).notNull(),
  message: text("message").notNull(),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
});

export const rateLimits = pgTable("rate_limits", {
  playerId: varchar("player_id", { length: DB_FIELD_LENGTHS.UUID }).primaryKey(), // Either guestId or walletAddress
  walletAddress: varchar("wallet_address", { length: DB_FIELD_LENGTHS.WALLET_ADDRESS }), // Optional
  accountId: varchar("account_id", { length: DB_FIELD_LENGTHS.UUID }).references(() => accounts.id), // nullable during migration
  lastMessage: timestamp("last_message"),
  messageCount: integer("message_count").notNull().default(0),
  lastAuth: timestamp("last_auth"),
  authCount: integer("auth_count").notNull().default(0),
  lastReset: timestamp("last_reset").notNull().defaultNow(),
});

export const jukeboxQueue = pgTable("jukebox_queue", {
  id: varchar("id", { length: DB_FIELD_LENGTHS.UUID }).primaryKey(),
  youtubeId: varchar("youtube_id", { length: 20 }).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  artist: varchar("artist", { length: 100 }).notNull(),
  duration: integer("duration").notNull(), // in seconds
  thumbnailUrl: text("thumbnail_url").notNull(),
  payerAddress: varchar("payer_address", { length: DB_FIELD_LENGTHS.WALLET_ADDRESS }).notNull(),
  payerAccountId: varchar("payer_account_id", { length: DB_FIELD_LENGTHS.UUID }).references(() => accounts.id), // nullable during migration
  transactionHash: varchar("transaction_hash", { length: 66 }).notNull().unique(), // CRITICAL: Unique constraint for idempotency
  price: varchar("price", { length: 20 }).notNull(), // USDC amount as string
  queuePosition: integer("queue_position").notNull(),
  playedAt: timestamp("played_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  status: varchar("status", { length: 20 }).notNull().default('pending'),
});

export const jukeboxHistory = pgTable("jukebox_history", {
  id: varchar("id", { length: DB_FIELD_LENGTHS.UUID }).primaryKey(),
  youtubeId: varchar("youtube_id", { length: 20 }).notNull(),
  title: varchar("title", { length: 200 }).notNull(),
  artist: varchar("artist", { length: 100 }).notNull(),
  duration: integer("duration").notNull(),
  payerAddress: varchar("payer_address", { length: DB_FIELD_LENGTHS.WALLET_ADDRESS }).notNull(),
  payerAccountId: varchar("payer_account_id", { length: DB_FIELD_LENGTHS.UUID }).references(() => accounts.id), // nullable during migration
  transactionHash: varchar("transaction_hash", { length: 66 }).notNull(),
  price: varchar("price", { length: 20 }).notNull(),
  playedAt: timestamp("played_at").notNull(),
  skipped: boolean("skipped").notNull().default(false),
  skipVotes: integer("skip_votes").notNull().default(0),
});

// CRITICAL SECURITY: Admin nonces table for durable anti-replay protection
export const adminNonces = pgTable("admin_nonces", {
  id: varchar("id", { length: DB_FIELD_LENGTHS.UUID }).primaryKey(),
  adminAddress: varchar("admin_address", { length: DB_FIELD_LENGTHS.WALLET_ADDRESS }).notNull(),
  nonce: varchar("nonce", { length: DB_FIELD_LENGTHS.UUID }).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  // Unique constraint on adminAddress + nonce to prevent replay
  uniqueAdminNonce: unique().on(table.adminAddress, table.nonce)
}));

export const jukeboxSettings = pgTable("jukebox_settings", {
  id: varchar("id", { length: 10 }).primaryKey().default("settings"),
  maxQueueLength: integer("max_queue_length").notNull().default(10),
  skipVotesRequired: integer("skip_votes_required").notNull().default(3),
  maxSongDuration: integer("max_song_duration").notNull().default(600), // 10 minutes
  isEnabled: boolean("is_enabled").notNull().default(true),
  currentSongId: varchar("current_song_id", { length: DB_FIELD_LENGTHS.UUID }),
  lastUpdated: timestamp("last_updated").notNull().defaultNow(),
});

// Accounts table - central user management with auto-generated UUIDs
export const accounts = pgTable("accounts", {
  id: varchar("id", { length: DB_FIELD_LENGTHS.UUID }).primaryKey().default(sql`gen_random_uuid()`),
  walletAddress: varchar("wallet_address", { length: DB_FIELD_LENGTHS.WALLET_ADDRESS }).notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// XP totals table - dedicated XP tracking separate from inventory
export const xpTotals = pgTable("xp_totals", {
  accountId: varchar("account_id", { length: DB_FIELD_LENGTHS.UUID }).primaryKey().references(() => accounts.id),
  total: integer("total").notNull().default(0),
  lastUpdated: timestamp("last_updated").notNull().defaultNow(),
});

export const inventoryItems = pgTable("inventory_items", {
  id: varchar("id", { length: DB_FIELD_LENGTHS.UUID }).primaryKey(),
  walletAddress: varchar("wallet_address", { length: DB_FIELD_LENGTHS.WALLET_ADDRESS }).notNull(),
  accountId: varchar("account_id", { length: DB_FIELD_LENGTHS.UUID }).references(() => accounts.id), // nullable during migration
  itemType: varchar("item_type", { length: 20 }).notNull(),
  itemId: varchar("item_id", { length: 100 }).notNull(),
  quantity: integer("quantity").notNull().default(0),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const playerSessions = pgTable("player_sessions", {
  sessionId: varchar("session_id", { length: DB_FIELD_LENGTHS.UUID }).primaryKey(),
  walletAddress: varchar("wallet_address", { length: DB_FIELD_LENGTHS.WALLET_ADDRESS }).notNull(),
  signature: text("signature").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  lastActive: timestamp("last_active").notNull().defaultNow(),
  expiresAt: timestamp("expires_at").notNull(),
});

// Housing System Tables - Club Penguin style personalized houses
export const houses = pgTable("houses", {
  id: varchar("id", { length: DB_FIELD_LENGTHS.UUID }).primaryKey().default(sql`gen_random_uuid()`),
  accountId: varchar("account_id", { length: DB_FIELD_LENGTHS.UUID }).notNull().unique().references(() => accounts.id),
  houseSlot: integer("house_slot").unique(), // 0-19, maps to physical house on map
  theme: varchar("theme", { length: 50 }).notNull().default('default'),
  privacy: varchar("privacy", { length: 20 }).notNull().default('public'), // 'public' | 'private' | 'friends'
  floorType: varchar("floor_type", { length: 50 }).default('wood_planks'),
  wallpaperType: varchar("wallpaper_type", { length: 50 }).default('white_paint'),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  lastUpdated: timestamp("last_updated").notNull().defaultNow(),
});

export const furnitureCatalog = pgTable("furniture_catalog", {
  id: varchar("id", { length: 50 }).primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  category: varchar("category", { length: 50 }).notNull(), // 'flooring', 'wallpaper', 'seating', 'tables', 'decorations', 'lighting', 'rugs'
  xpCost: integer("xp_cost").notNull(),
  width: integer("width").notNull(), // In pixels for collision detection
  height: integer("height").notNull(),
  color: varchar("color", { length: 20 }).notNull(), // Main color for rendering
  isInteractive: boolean("is_interactive").notNull().default(false),
  interactionType: varchar("interaction_type", { length: 30 }), // 'sit', 'play', 'light'
  description: text("description"),
  spriteData: jsonb("sprite_data"), // Stores sprite coordinates or rendering data
});

export const furnitureInventory = pgTable("furniture_inventory", {
  id: varchar("id", { length: DB_FIELD_LENGTHS.UUID }).primaryKey().default(sql`gen_random_uuid()`),
  accountId: varchar("account_id", { length: DB_FIELD_LENGTHS.UUID }).notNull().references(() => accounts.id),
  furnitureId: varchar("furniture_id", { length: 50 }).notNull().references(() => furnitureCatalog.id),
  quantity: integer("quantity").notNull().default(0),
  purchasedAt: timestamp("purchased_at").notNull().defaultNow(),
}, (table) => ({
  // Unique constraint on accountId + furnitureId
  uniqueAccountFurniture: unique().on(table.accountId, table.furnitureId)
}));

export const houseLayouts = pgTable("house_layouts", {
  id: varchar("id", { length: DB_FIELD_LENGTHS.UUID }).primaryKey().default(sql`gen_random_uuid()`),
  houseId: varchar("house_id", { length: DB_FIELD_LENGTHS.UUID }).notNull().references(() => houses.id),
  furnitureId: varchar("furniture_id", { length: 50 }).notNull().references(() => furnitureCatalog.id),
  x: integer("x").notNull(), // Position in house (0-800)
  y: integer("y").notNull(), // Position in house (0-600)
  rotation: integer("rotation").notNull().default(0), // 0, 90, 180, 270 degrees
  zIndex: integer("z_index").notNull().default(0), // Layering order
  placedAt: timestamp("placed_at").notNull().defaultNow(),
});

export const houseGuestbook = pgTable("house_guestbook", {
  id: varchar("id", { length: DB_FIELD_LENGTHS.UUID }).primaryKey().default(sql`gen_random_uuid()`),
  houseId: varchar("house_id", { length: DB_FIELD_LENGTHS.UUID }).notNull().references(() => houses.id),
  visitorAccountId: varchar("visitor_account_id", { length: DB_FIELD_LENGTHS.UUID }).notNull().references(() => accounts.id),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Insert schemas
export const insertPlayerSchema = createInsertSchema(players).omit({
  lastActive: true,
});

export const insertChatMessageSchema = createInsertSchema(chatMessages).omit({
  timestamp: true,
});

export const insertRateLimitSchema = createInsertSchema(rateLimits).omit({
  lastReset: true,
});

export const insertJukeboxQueueSchema = createInsertSchema(jukeboxQueue).omit({
  createdAt: true,
});

export const insertJukeboxHistorySchema = createInsertSchema(jukeboxHistory);

export const insertJukeboxSettingsSchema = createInsertSchema(jukeboxSettings).omit({
  lastUpdated: true,
});

// CRITICAL SECURITY: Admin nonces insert schema
export const insertAdminNonceSchema = createInsertSchema(adminNonces).omit({
  createdAt: true,
});

export const insertInventoryItemSchema = createInsertSchema(inventoryItems).omit({
  createdAt: true,
});

export const insertAccountSchema = createInsertSchema(accounts).omit({
  id: true,
  createdAt: true,
});

export const insertXpTotalSchema = createInsertSchema(xpTotals).omit({
  lastUpdated: true,
});

export const insertPlayerSessionSchema = createInsertSchema(playerSessions).omit({
  createdAt: true,
  lastActive: true,
});

// Housing insert schemas
export const insertHouseSchema = createInsertSchema(houses).omit({
  id: true,
  createdAt: true,
  lastUpdated: true,
});

export const insertFurnitureCatalogSchema = createInsertSchema(furnitureCatalog);

export const insertFurnitureInventorySchema = createInsertSchema(furnitureInventory).omit({
  id: true,
  purchasedAt: true,
});

export const insertHouseLayoutSchema = createInsertSchema(houseLayouts).omit({
  id: true,
  placedAt: true,
});

export const insertHouseGuestbookSchema = createInsertSchema(houseGuestbook).omit({
  id: true,
  createdAt: true,
});

// Jukebox validation schemas
export const youtubeSearchSchema = z.object({
  query: z.string().min(1).max(100),
  maxResults: z.number().min(1).max(25).optional().default(10),
});

export const purchaseSongSchema = z.object({
  youtubeId: z.string().min(1).max(20),
  title: z.string().min(1).max(200),
  artist: z.string().min(1).max(100),
  duration: z.number().min(1).max(600), // max 10 minutes
  thumbnailUrl: z.string().url(),
});

export const skipVoteSchema = z.object({
  songId: z.string().min(1),
});

export const addSongToQueueSchema = z.object({
  youtubeId: z.string().min(1).max(20),
  title: z.string().min(1).max(200),
  artist: z.string().min(1).max(100),
  duration: z.number().int().positive().max(600),
  thumbnailUrl: z.string().url(),
  payerAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/),
  transactionHash: z.string().regex(/^0x[a-fA-F0-9]{64}$/),
  price: z.string(),
});

// Types
export type User = typeof players.$inferSelect;
export type InsertUser = z.infer<typeof insertPlayerSchema>;
export type ChatMessageDB = typeof chatMessages.$inferSelect;
export type InsertChatMessage = z.infer<typeof insertChatMessageSchema>;
export type RateLimit = typeof rateLimits.$inferSelect;
export type InsertRateLimit = z.infer<typeof insertRateLimitSchema>;

export type JukeboxQueueDB = typeof jukeboxQueue.$inferSelect;
export type InsertJukeboxQueue = z.infer<typeof insertJukeboxQueueSchema>;
export type JukeboxHistoryDB = typeof jukeboxHistory.$inferSelect;
export type InsertJukeboxHistory = z.infer<typeof insertJukeboxHistorySchema>;
export type JukeboxSettingsDB = typeof jukeboxSettings.$inferSelect;
export type InsertJukeboxSettings = z.infer<typeof insertJukeboxSettingsSchema>;

// CRITICAL SECURITY: Admin nonces types
export type AdminNonceDB = typeof adminNonces.$inferSelect;
export type InsertAdminNonce = z.infer<typeof insertAdminNonceSchema>;

// Inventory types
export type InventoryItemDB = typeof inventoryItems.$inferSelect;
export type InsertInventoryItem = z.infer<typeof insertInventoryItemSchema>;

// Account types
export type AccountDB = typeof accounts.$inferSelect;
export type InsertAccount = z.infer<typeof insertAccountSchema>;

// XP totals types
export type XpTotalDB = typeof xpTotals.$inferSelect;
export type InsertXpTotal = z.infer<typeof insertXpTotalSchema>;

// Session types
export type PlayerSessionDB = typeof playerSessions.$inferSelect;
export type InsertPlayerSession = z.infer<typeof insertPlayerSessionSchema>;

export type YoutubeSearchData = z.infer<typeof youtubeSearchSchema>;
export type PurchaseSongData = z.infer<typeof purchaseSongSchema>;
export type SkipVoteData = z.infer<typeof skipVoteSchema>;

// Housing types
export type HouseDB = typeof houses.$inferSelect;
export type InsertHouse = z.infer<typeof insertHouseSchema>;
export type FurnitureCatalogDB = typeof furnitureCatalog.$inferSelect;
export type InsertFurnitureCatalog = z.infer<typeof insertFurnitureCatalogSchema>;
export type FurnitureInventoryDB = typeof furnitureInventory.$inferSelect;
export type InsertFurnitureInventory = z.infer<typeof insertFurnitureInventorySchema>;
export type HouseLayoutDB = typeof houseLayouts.$inferSelect;
export type InsertHouseLayout = z.infer<typeof insertHouseLayoutSchema>;
export type HouseGuestbookDB = typeof houseGuestbook.$inferSelect;
export type InsertHouseGuestbook = z.infer<typeof insertHouseGuestbookSchema>;

// Housing frontend interfaces
export interface House {
  id: string;
  accountId: string;
  houseSlot: number | null;
  theme: string;
  privacy: 'public' | 'private' | 'friends';
  floorType: string | null;
  wallpaperType: string | null;
  createdAt: number;
  lastUpdated: number;
}

export interface FurnitureItem {
  id: string;
  name: string;
  category: string;
  xpCost: number;
  width: number;
  height: number;
  color: string;
  isInteractive: boolean;
  interactionType: string | null;
  description: string | null;
  spriteData: any;
}

export interface PlacedFurniture {
  id: string;
  houseId: string;
  furnitureId: string;
  x: number;
  y: number;
  rotation: number;
  zIndex: number;
  placedAt: number;
}

export interface FurnitureInventoryItem {
  id: string;
  accountId: string;
  furnitureId: string;
  quantity: number;
  purchasedAt: number;
}

// Housing validation schemas
export const purchaseFurnitureSchema = z.object({
  furnitureId: z.string().min(1).max(50),
  quantity: z.number().int().positive().default(1),
});

export const updateHouseLayoutSchema = z.object({
  items: z.array(z.object({
    id: z.string().optional(), // Optional for new items
    furnitureId: z.string().min(1).max(50),
    x: z.number().int().min(0).max(800),
    y: z.number().int().min(0).max(600),
    rotation: z.number().int().min(0).max(270),
    zIndex: z.number().int().min(0),
  })),
});

export const updateHouseSettingsSchema = z.object({
  theme: z.string().max(50).optional(),
  privacy: z.enum(['public', 'private', 'friends']).optional(),
  floorType: z.string().max(50).optional(),
  wallpaperType: z.string().max(50).optional(),
});

export const addGuestbookEntrySchema = z.object({
  message: z.string().min(1).max(200),
});

export const furnitureCategorySchema = z.enum([
  'flooring',
  'wallpaper',
  'seating',
  'tables',
  'decorations',
  'lighting'
]);

export type PurchaseFurnitureData = z.infer<typeof purchaseFurnitureSchema>;
export type UpdateHouseLayoutData = z.infer<typeof updateHouseLayoutSchema>;
export type UpdateHouseSettingsData = z.infer<typeof updateHouseSettingsSchema>;
export type AddGuestbookEntryData = z.infer<typeof addGuestbookEntrySchema>;
export type FurnitureCategory = z.infer<typeof furnitureCategorySchema>;

// ===== PORTAL SYSTEM =====

// Portal types for different destinations
export type PortalType = 'website' | 'video' | 'game' | 'world';

// Portal table - stores all dimensional portals in the world
export const portals = pgTable("portals", {
  id: varchar("id", { length: DB_FIELD_LENGTHS.UUID }).primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 100 }).notNull(),
  type: varchar("type", { length: 20 }).notNull(), // 'website', 'video', 'game', 'world'
  targetUrl: text("target_url").notNull(), // URL or identifier for the destination
  description: text("description"),
  
  // World position (2D coordinates in the 2000x2000 world)
  positionX: real("position_x").notNull(),
  positionY: real("position_y").notNull(),
  orientation: real("orientation").notNull().default(0), // Rotation in radians
  
  // Visual configuration
  visualTheme: varchar("visual_theme", { length: 50 }).notNull().default('default'), // Color/style theme
  particleColor: varchar("particle_color", { length: 20 }).notNull().default('#00ffff'), // Hex color for particles
  glowColor: varchar("glow_color", { length: 20 }).notNull().default('#00ffff'), // Hex color for glow
  
  // Interaction settings
  interactionRadius: real("interaction_radius").notNull().default(50), // Distance at which player can enter
  requiresConfirmation: boolean("requires_confirmation").notNull().default(true),
  
  // State
  active: boolean("active").notNull().default(true),
  usageCount: integer("usage_count").notNull().default(0),
  
  // Metadata
  createdAt: timestamp("created_at").notNull().defaultNow(),
  lastUsed: timestamp("last_used"),
});

// Portal usage log - track when players use portals
export const portalUsageLogs = pgTable("portal_usage_logs", {
  id: varchar("id", { length: DB_FIELD_LENGTHS.UUID }).primaryKey().default(sql`gen_random_uuid()`),
  portalId: varchar("portal_id", { length: DB_FIELD_LENGTHS.UUID }).notNull().references(() => portals.id),
  accountId: varchar("account_id", { length: DB_FIELD_LENGTHS.UUID }).notNull().references(() => accounts.id),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
});

// Insert schemas
export const insertPortalSchema = createInsertSchema(portals).omit({
  id: true,
  usageCount: true,
  createdAt: true,
  lastUsed: true,
});

export const insertPortalUsageLogSchema = createInsertSchema(portalUsageLogs).omit({
  id: true,
  timestamp: true,
});

// Frontend Portal interface
export interface Portal {
  id: string;
  name: string;
  type: PortalType;
  targetUrl: string;
  description: string | null;
  positionX: number;
  positionY: number;
  orientation: number;
  visualTheme: string;
  particleColor: string;
  glowColor: string;
  interactionRadius: number;
  requiresConfirmation: boolean;
  active: boolean;
  usageCount: number;
  createdAt: number;
  lastUsed: number | null;
}

// Portal validation schemas
export const createPortalSchema = z.object({
  name: z.string().min(1).max(100),
  type: z.enum(['website', 'video', 'game', 'world']),
  targetUrl: z.string().url(),
  description: z.string().max(500).optional(),
  positionX: z.number().min(WORLD.MIN_X).max(WORLD.MAX_X),
  positionY: z.number().min(WORLD.MIN_Y).max(WORLD.MAX_Y),
  orientation: z.number().min(0).max(Math.PI * 2).optional().default(0),
  visualTheme: z.string().max(50).optional().default('default'),
  particleColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().default('#00ffff'),
  glowColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().default('#00ffff'),
  interactionRadius: z.number().min(10).max(200).optional().default(50),
  requiresConfirmation: z.boolean().optional().default(true),
  active: z.boolean().optional().default(true),
});

export const updatePortalSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  type: z.enum(['website', 'video', 'game', 'world']).optional(),
  targetUrl: z.string().url().optional(),
  description: z.string().max(500).optional(),
  positionX: z.number().min(WORLD.MIN_X).max(WORLD.MAX_X).optional(),
  positionY: z.number().min(WORLD.MIN_Y).max(WORLD.MAX_Y).optional(),
  orientation: z.number().min(0).max(Math.PI * 2).optional(),
  visualTheme: z.string().max(50).optional(),
  particleColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  glowColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  interactionRadius: z.number().min(10).max(200).optional(),
  requiresConfirmation: z.boolean().optional(),
  active: z.boolean().optional(),
});

export const logPortalUsageSchema = z.object({
  portalId: z.string().uuid(),
});

// Types
export type PortalDB = typeof portals.$inferSelect;
export type InsertPortal = z.infer<typeof insertPortalSchema>;
export type PortalUsageLogDB = typeof portalUsageLogs.$inferSelect;
export type InsertPortalUsageLog = z.infer<typeof insertPortalUsageLogSchema>;
export type CreatePortalData = z.infer<typeof createPortalSchema>;
export type UpdatePortalData = z.infer<typeof updatePortalSchema>;
export type LogPortalUsageData = z.infer<typeof logPortalUsageSchema>;

// WebSocket messages for portal system
export interface PortalEnteredData {
  playerId: string;
  portalId: string;
  portalName: string;
  position: { x: number; y: number };
}

export interface PortalExitedData {
  playerId: string;
  portalId: string;
}

// Add to ServerMessage union type
export type ServerMessageWithPortals =
  | ServerMessage
  | { type: 'portal_entered'; data: PortalEnteredData }
  | { type: 'portal_exited'; data: PortalExitedData };
