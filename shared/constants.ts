/**
 * Game Constants
 * Centralized configuration values used throughout the application
 */

// World & Game Dimensions
export const WORLD = {
  WIDTH: 2000,
  HEIGHT: 2000,
  MIN_X: 0,
  MIN_Y: 0,
  MAX_X: 2000,
  MAX_Y: 2000,
  SPAWN_X: 1200, // Safe spawn away from buildings
  SPAWN_Y: 1200, // Safe spawn away from buildings
} as const;

// Player Configuration
export const PLAYER = {
  SIZE: 24, // Player avatar size in pixels
  BORDER_MARGIN: 12, // Half of player size for positioning
  MOVEMENT_SPEED: 3, // Pixels per frame
  MIN_POSITION: 12, // Minimum position (BORDER_MARGIN)
  MAX_POSITION_X: 1988, // WORLD.MAX_X - BORDER_MARGIN
  MAX_POSITION_Y: 1988, // WORLD.MAX_Y - BORDER_MARGIN
} as const;

// Portal/Pathway Configuration
export const PORTAL = {
  X: 2000, // Right edge of world
  Y: 1000, // Center vertically
  WIDTH: 100,
  HEIGHT: 200,
} as const;

// Audio Configuration
export const AUDIO = {
  WALKING_SOUND_DURATION_MS: 1000,
  WALKING_SOUND_COOLDOWN_MS: 200,
  VOLUME: 0.3,
} as const;

// Animation & Rendering
export const ANIMATION = {
  TILE_SIZE: 40, // Grass tile size
  RING_BLAST_DURATION_MS: 1500,
  RING_BLAST_MAX_RADIUS: 120,
  TIP_ANIMATION_DURATION_MS: 3000,
  TIP_ANIMATION_FLOAT_HEIGHT: 50, // Pixels to float upward
} as const;

// Network & Performance
export const NETWORK = {
  HEARTBEAT_INTERVAL_MS: 30000, // 30 seconds
  RECONNECT_DELAY_MS: 3000,
  NETWORK_UPDATE_INTERVAL_MS: 50,
  PING_TIMEOUT_MS: 5000,
} as const;

// Server Configuration
export const SERVER = {
  MAX_PLAYERS: 50,
  INACTIVE_PLAYER_CLEANUP_INTERVAL_MS: 30000, // 30 seconds
  PLAYER_INACTIVITY_THRESHOLD_MS: 2700000, // 45 minutes
  NONCE_VALIDITY_MS: 120000, // 2 minutes
} as const;

// Chat Configuration
export const CHAT = {
  MAX_MESSAGE_LENGTH: 500,
  PROXIMITY_RANGE: 150, // Distance in pixels for proximity chat
  RATE_LIMIT: {
    MESSAGE_COOLDOWN_MS: 2000, // 2 seconds between messages
    MESSAGE_WINDOW_MS: 10000, // 10 second window
    MAX_MESSAGES_PER_WINDOW: 5,
    TIMEOUT_DURATION_MS: 30000, // 30 seconds timeout
  },
} as const;

// Authentication Rate Limiting
export const AUTH_RATE_LIMIT = {
  COOLDOWN_MS: 5000, // 5 seconds between auth attempts
  WINDOW_MS: 300000, // 5 minute window
  MAX_ATTEMPTS_PER_WINDOW: 5,
  TIMEOUT_DURATION_MS: 900000, // 15 minutes timeout
} as const;

// Database Field Lengths
export const DB_FIELD_LENGTHS = {
  WALLET_ADDRESS: 42, // 0x + 40 hex chars
  UUID: 50, // Increased from 36 to accommodate various UUID formats
  DISPLAY_NAME_MAX: 100,
  COLOR_HEX: 7, // #RRGGBB
} as const;

// Player Colors (deterministic color palette)
export const PLAYER_COLORS = [
  '#FF6B6B', // Red
  '#4DABF7', // Blue  
  '#B197FC', // Purple
  '#FFB347', // Orange
  '#00FFFF', // Cyan
  '#51CF66', // Green
  '#FF8CC8', // Pink
  '#FFE066', // Yellow
] as const;

// UI Messages
export const MESSAGES = {
  NONCE_MESSAGE_PREFIX: 'Sign this message to enter: ',
  CONNECTION_ERROR: 'Connection error occurred',
  RECONNECTING: 'Lost connection. Attempting reconnection...',
  RATE_LIMITED: 'Too many messages. Please slow down.',
} as const;

// WebSocket Close Codes
export const WS_CLOSE_CODES = {
  NORMAL_CLOSURE: 1000,
  GOING_AWAY: 1001,
  PROTOCOL_ERROR: 1002,
  UNSUPPORTED_DATA: 1003,
} as const;

// Jukebox Configuration
export const JUKEBOX = {
  X: 1000, // Jukebox position in void world
  Y: 150,
  MAX_QUEUE_LENGTH: 10,
  MAX_SONG_DURATION: 600, // 10 minutes in seconds
  SKIP_VOTES_REQUIRED: 3,
  ENABLED: true,
  PRICE_USDC: "1000000", // 1 USDC in wei (6 decimals)
} as const;

// Admin wallet addresses authorized to skip songs (CRITICAL SECURITY)
export const ADMIN_WALLETS = [
  // Add your admin wallet addresses here for production - normalized to lowercase for consistent comparison
  "0x0000000000000000000000000000000000000000" // Default placeholder - REPLACE with real admin address
] as const;

// Housing System Configuration - Club Penguin style
export const HOUSING = {
  // Housing District location (hallway entrance on main map)
  HALLWAY_X: 1700,
  HALLWAY_Y: 100,
  HALLWAY_WIDTH: 200,
  HALLWAY_HEIGHT: 100,
  
  // Housing District dimensions (separate zone)
  DISTRICT_WIDTH: 1200,
  DISTRICT_HEIGHT: 800,
  
  // Individual house dimensions
  HOUSE_WIDTH: 800,
  HOUSE_HEIGHT: 600,
  
  // House grid layout in district
  HOUSES_PER_ROW: 5,
  HOUSE_DOOR_WIDTH: 60,
  HOUSE_DOOR_HEIGHT: 80,
  HOUSE_DOOR_SPACING_X: 180,
  HOUSE_DOOR_SPACING_Y: 150,
  HOUSE_DOOR_START_X: 150,
  HOUSE_DOOR_START_Y: 150,
  
  // Furniture constraints
  MAX_FURNITURE_PER_HOUSE: 100,
  MIN_FURNITURE_SPACING: 10,
} as const;