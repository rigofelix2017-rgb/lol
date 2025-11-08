import { Player, ChatMessage, JukeboxSong, InventoryItem, PlayerSession, players, chatMessages, rateLimits, jukeboxQueue, jukeboxHistory, jukeboxSettings, adminNonces, inventoryItems, accounts, xpTotals, playerSessions, houses, furnitureCatalog, furnitureInventory, houseLayouts, houseGuestbook, portals, portalUsageLogs, AccountDB, XpTotalDB, PlayerSessionDB, InsertPlayerSession, House, FurnitureItem, PlacedFurniture, FurnitureInventoryItem, HouseGuestbookDB, UpdateHouseSettingsData, UpdateHouseLayoutData, Portal, CreatePortalData, UpdatePortalData } from "@shared/schema";
import { randomUUID } from "crypto";
import { db } from "./db";
import { eq, desc, asc, and, lt, gt, sql } from "drizzle-orm";

export interface IStorage {
  // Account management
  findOrCreateAccount(walletAddress: string): Promise<AccountDB>;
  getAccountByWallet(walletAddress: string): Promise<AccountDB | undefined>;
  getAccountById(accountId: string): Promise<AccountDB | undefined>;
  
  // Player management
  addPlayer(player: Player): Promise<void>;
  removePlayer(playerId: string): Promise<void>;
  updatePlayerPosition(playerId: string, position: { x: number; y: number }): Promise<void>;
  updatePlayerActivity(playerId: string): Promise<void>;
  getPlayer(playerId: string): Promise<Player | undefined>;
  getAllPlayers(): Promise<Player[]>;
  getConnectedPlayers(): Promise<Player[]>;
  
  // Chat management
  addChatMessage(message: ChatMessage): Promise<void>;
  getChatHistory(): Promise<ChatMessage[]>;
  
  // Rate limiting
  checkRateLimit(playerId: string, type: 'chat' | 'auth'): Promise<boolean>;
  updateRateLimit(playerId: string, type: 'chat' | 'auth'): Promise<void>;

  // Jukebox management
  addToJukeboxQueue(song: JukeboxSong): Promise<void>;
  getJukeboxQueue(): Promise<JukeboxSong[]>;
  getCurrentSong(): Promise<JukeboxSong | null>;
  getNextSongInQueue(): Promise<JukeboxSong | null>;
  markSongAsPlaying(songId: string): Promise<void>;
  completeSong(songId: string): Promise<void>;
  advanceCurrentSong(expectedCurrentId: string): Promise<{ success: boolean; nextSong: JukeboxSong | null; reason?: string; }>;
  skipSong(songId: string): Promise<void>;
  removeFromQueue(songId: string): Promise<void>;
  getJukeboxHistory(): Promise<JukeboxSong[]>;
  // Idempotency protection
  isTransactionProcessed(transactionHash: string): Promise<boolean>;
  markTransactionProcessed(transactionHash: string): Promise<void>;
  
  // Admin nonce management (CRITICAL SECURITY)
  generateAdminNonce(adminAddress: string): Promise<{ nonce: string; expiresAt: number }>;
  validateAndConsumeAdminNonce(adminAddress: string, nonce: string): Promise<boolean>;
  
  // XP management (account-based)
  addXP(accountId: string, amount: number, source?: string): Promise<number>;
  getPlayerXP(accountId: string): Promise<number>;
  getPlayerXPByWallet(walletAddress: string): Promise<number>;
  
  // Session management
  createSession(sessionData: Omit<PlayerSession, 'createdAt' | 'lastActive'>): Promise<PlayerSession>;
  getSession(sessionId: string): Promise<PlayerSession | undefined>;
  getSessionByWallet(walletAddress: string): Promise<PlayerSession | undefined>;
  updateSessionActivity(sessionId: string): Promise<void>;
  deleteSession(sessionId: string): Promise<void>;
  cleanupExpiredSessions(): Promise<number>; // Returns number of deleted sessions
  
  // Housing management
  findOrCreateHouse(accountId: string): Promise<import("@shared/schema").House>;
  getHouse(accountId: string): Promise<import("@shared/schema").House | undefined>;
  getAllHouses(): Promise<import("@shared/schema").House[]>;
  updateHouseSettings(accountId: string, settings: import("@shared/schema").UpdateHouseSettingsData): Promise<void>;
  
  // Furniture catalog
  getFurnitureCatalog(): Promise<import("@shared/schema").FurnitureItem[]>;
  getFurnitureCatalogByCategory(category: string): Promise<import("@shared/schema").FurnitureItem[]>;
  getFurnitureItem(furnitureId: string): Promise<import("@shared/schema").FurnitureItem | undefined>;
  
  // Furniture inventory
  getFurnitureInventory(accountId: string): Promise<Array<import("@shared/schema").FurnitureInventoryItem & { furniture: import("@shared/schema").FurnitureItem }>>;
  purchaseFurniture(accountId: string, furnitureId: string, quantity: number): Promise<{ success: boolean; currentXP: number; message?: string }>;
  
  // House layouts
  getHouseLayout(houseId: string): Promise<Array<import("@shared/schema").PlacedFurniture & { furniture: import("@shared/schema").FurnitureItem }>>;
  updateHouseLayout(houseId: string, accountId: string, items: import("@shared/schema").UpdateHouseLayoutData['items']): Promise<void>;
  clearHouseLayout(houseId: string): Promise<void>;
  
  // Guestbook
  addGuestbookEntry(houseId: string, visitorAccountId: string, message: string): Promise<void>;
  getGuestbookEntries(houseId: string, limit?: number): Promise<import("@shared/schema").HouseGuestbookDB[]>;
  
  // Portal management
  getAllPortals(): Promise<import("@shared/schema").Portal[]>;
  getActivePortals(): Promise<import("@shared/schema").Portal[]>;
  getPortal(portalId: string): Promise<import("@shared/schema").Portal | undefined>;
  createPortal(portalData: import("@shared/schema").CreatePortalData): Promise<import("@shared/schema").Portal>;
  updatePortal(portalId: string, updates: import("@shared/schema").UpdatePortalData): Promise<void>;
  deletePortal(portalId: string): Promise<void>;
  logPortalUsage(portalId: string, accountId: string): Promise<void>;
  incrementPortalUsage(portalId: string): Promise<void>;
}

export class MemStorage implements IStorage {
  private players: Map<string, Player>;
  private chatHistory: ChatMessage[];
  private rateLimits: Map<string, { lastMessage: number; messageCount: number; lastAuth: number; authCount: number }>;
  private jukeboxQueue: JukeboxSong[];
  private jukeboxHistory: JukeboxSong[];
  private currentSong: JukeboxSong | null;
  private processedTransactions: Set<string>;
  private adminNonces: Map<string, { nonce: string; expiresAt: number }>;
  private accounts: Map<string, AccountDB>; // walletAddress -> AccountDB
  private xpTotals: Map<string, number>; // accountId -> XP total
  private sessions: Map<string, PlayerSession>; // sessionId -> PlayerSession
  private advancementMutex: Promise<void> = Promise.resolve(); // Mutex for atomic song advancement
  
  constructor() {
    this.players = new Map();
    this.chatHistory = [];
    this.rateLimits = new Map();
    this.jukeboxQueue = [];
    this.jukeboxHistory = [];
    this.currentSong = null;
    this.processedTransactions = new Set();
    this.adminNonces = new Map();
    this.accounts = new Map();
    this.xpTotals = new Map();
    this.sessions = new Map();
  }

  // Account management methods for MemStorage
  async findOrCreateAccount(walletAddress: string): Promise<AccountDB> {
    let account = this.accounts.get(walletAddress);
    if (!account) {
      account = {
        id: randomUUID(),
        walletAddress,
        createdAt: new Date(),
      };
      this.accounts.set(walletAddress, account);
      // Initialize XP total for new account
      this.xpTotals.set(account.id, 0);
    }
    return account;
  }

  async getAccountByWallet(walletAddress: string): Promise<AccountDB | undefined> {
    return this.accounts.get(walletAddress);
  }

  async getAccountById(accountId: string): Promise<AccountDB | undefined> {
    for (const account of Array.from(this.accounts.values())) {
      if (account.id === accountId) {
        return account;
      }
    }
    return undefined;
  }

  async addPlayer(player: Player): Promise<void> {
    this.players.set(player.id, player);
  }

  async removePlayer(playerId: string): Promise<void> {
    this.players.delete(playerId);
  }

  async updatePlayerPosition(playerId: string, position: { x: number; y: number }): Promise<void> {
    const player = this.players.get(playerId);
    if (player) {
      player.position = position;
      player.lastActive = Date.now();
    }
  }

  async updatePlayerActivity(playerId: string): Promise<void> {
    const player = this.players.get(playerId);
    if (player) {
      player.lastActive = Date.now();
    }
  }

  async getPlayer(playerId: string): Promise<Player | undefined> {
    return this.players.get(playerId);
  }

  async getAllPlayers(): Promise<Player[]> {
    return Array.from(this.players.values());
  }

  async getConnectedPlayers(): Promise<Player[]> {
    return Array.from(this.players.values()).filter(player => player.connected);
  }

  async addChatMessage(message: ChatMessage): Promise<void> {
    this.chatHistory.push(message);
  }

  async getChatHistory(): Promise<ChatMessage[]> {
    return this.chatHistory;
  }

  async checkRateLimit(playerId: string, type: 'chat' | 'auth'): Promise<boolean> {
    const now = Date.now();
    const limits = this.rateLimits.get(playerId);
    
    if (!limits) {
      return true; // No previous activity, allow
    }
    
    if (type === 'chat') {
      // Allow 1 message per 2 seconds, max 5 in 10 seconds
      const timeSinceLastMessage = now - limits.lastMessage;
      if (timeSinceLastMessage < 2000) return false;
      
      // Reset count if more than 10 seconds passed
      if (timeSinceLastMessage > 10000) {
        limits.messageCount = 0;
      }
      
      return limits.messageCount < 5;
    } else {
      // Auth: allow 1 attempt per 5 seconds
      return (now - limits.lastAuth) >= 5000;
    }
  }

  async updateRateLimit(playerId: string, type: 'chat' | 'auth'): Promise<void> {
    const now = Date.now();
    const limits = this.rateLimits.get(playerId) || {
      lastMessage: 0,
      messageCount: 0,
      lastAuth: 0,
      authCount: 0
    };
    
    if (type === 'chat') {
      limits.lastMessage = now;
      limits.messageCount += 1;
    } else {
      limits.lastAuth = now;
      limits.authCount += 1;
    }
    
    this.rateLimits.set(playerId, limits);
  }

  // Jukebox methods for MemStorage
  async addToJukeboxQueue(song: JukeboxSong): Promise<void> {
    this.jukeboxQueue.push(song);
  }

  async getJukeboxQueue(): Promise<JukeboxSong[]> {
    return this.jukeboxQueue.filter(song => song.status === 'pending');
  }

  async getCurrentSong(): Promise<JukeboxSong | null> {
    return this.currentSong;
  }

  async getNextSongInQueue(): Promise<JukeboxSong | null> {
    const queue = await this.getJukeboxQueue();
    return queue.length > 0 ? queue[0] : null;
  }

  async markSongAsPlaying(songId: string): Promise<void> {
    const song = this.jukeboxQueue.find(s => s.id === songId);
    if (song) {
      song.status = 'playing';
      song.playedAt = Date.now();
      this.currentSong = song;
    }
  }

  async completeSong(songId: string): Promise<void> {
    const song = this.jukeboxQueue.find(s => s.id === songId);
    if (song) {
      song.status = 'completed';
      this.jukeboxHistory.push(song);
      this.currentSong = null;
      // Remove from queue
      this.jukeboxQueue = this.jukeboxQueue.filter(s => s.id !== songId);
    }
  }

  // Atomic song advancement with race condition protection for MemStorage
  // Atomic song advancement with mutex protection - single source of truth for state transitions
  async advanceCurrentSong(expectedCurrentId: string): Promise<{
    success: boolean;
    nextSong: JukeboxSong | null;
    reason?: string;
  }> {
    // Use mutex for serialization but return the actual result
    const resultPromise = this.advancementMutex.then(async () => {
      try {
        // Get the current song that's playing
        const currentSong = this.currentSong;
        
        // If no current song, promote next song if available (consistent behavior)
        if (!currentSong) {
          const nextSong = await this.getNextSongInQueue();
          if (nextSong) {
            await this.markSongAsPlaying(nextSong.id);
            const updatedNextSong = this.currentSong;
            return { success: true, nextSong: updatedNextSong, reason: 'no_current_auto_started' };
          }
          return { success: true, nextSong: null, reason: 'no_current_song' };
        }
        
        // If current song ID doesn't match expected, another client already advanced
        if (currentSong.id !== expectedCurrentId) {
          const nextSong = this.currentSong;
          return { success: true, nextSong, reason: 'already_advanced' };
        }
        
        // Atomic advance: complete current song and promote next
        await this.completeSong(currentSong.id);
        
        // Get next song and start it if exists (storage is single authority)
        const nextSong = await this.getNextSongInQueue();
        if (nextSong) {
          await this.markSongAsPlaying(nextSong.id);
          // Return the updated current song with playedAt timestamp
          const updatedNextSong = this.currentSong;
          return { success: true, nextSong: updatedNextSong, reason: 'advanced_to_next' };
        }
        
        return { success: true, nextSong: null, reason: 'queue_empty' };
      } catch (error) {
        console.error('Error advancing current song:', error);
        return { success: false, nextSong: null, reason: 'error' };
      }
    });
    
    // Update mutex chain for next operations but return the actual result
    this.advancementMutex = resultPromise.then(() => undefined);
    return resultPromise;
  }

  async skipSong(songId: string): Promise<void> {
    const song = this.jukeboxQueue.find(s => s.id === songId);
    if (song) {
      song.status = 'skipped';
      this.jukeboxHistory.push(song);
      this.currentSong = null;
      // Remove from queue
      this.jukeboxQueue = this.jukeboxQueue.filter(s => s.id !== songId);
    }
  }

  async removeFromQueue(songId: string): Promise<void> {
    this.jukeboxQueue = this.jukeboxQueue.filter(s => s.id !== songId);
  }

  async getJukeboxHistory(): Promise<JukeboxSong[]> {
    return this.jukeboxHistory;
  }

  // Idempotency protection for MemStorage
  async isTransactionProcessed(transactionHash: string): Promise<boolean> {
    return this.processedTransactions.has(transactionHash);
  }

  async markTransactionProcessed(transactionHash: string): Promise<void> {
    this.processedTransactions.add(transactionHash);
  }

  // CRITICAL SECURITY: Admin nonce management for MemStorage
  async generateAdminNonce(adminAddress: string): Promise<{ nonce: string; expiresAt: number }> {
    const nonce = randomUUID();
    const expiresAt = Date.now() + (5 * 60 * 1000); // 5 minutes
    
    // Clean up expired nonces
    this.adminNonces.forEach((value, key) => {
      if (value.expiresAt < Date.now()) {
        this.adminNonces.delete(key);
      }
    });
    
    this.adminNonces.set(`${adminAddress}:${nonce}`, { nonce, expiresAt });
    return { nonce, expiresAt };
  }

  async validateAndConsumeAdminNonce(adminAddress: string, nonce: string): Promise<boolean> {
    const key = `${adminAddress}:${nonce}`;
    const entry = this.adminNonces.get(key);
    
    if (!entry || entry.expiresAt < Date.now()) {
      return false; // Expired or invalid
    }
    
    // Consume the nonce (single use)
    this.adminNonces.delete(key);
    return true;
  }

  // XP management for MemStorage (now account-based)
  async addXP(accountId: string, amount: number, source?: string): Promise<number> {
    const currentXP = this.xpTotals.get(accountId) || 0;
    const newTotal = currentXP + amount;
    this.xpTotals.set(accountId, newTotal);
    return newTotal;
  }

  async getPlayerXP(accountId: string): Promise<number> {
    return this.xpTotals.get(accountId) || 0;
  }

  async getPlayerXPByWallet(walletAddress: string): Promise<number> {
    const account = await this.getAccountByWallet(walletAddress);
    if (!account) return 0;
    return this.getPlayerXP(account.id);
  }

  // Session management methods for MemStorage
  async createSession(sessionData: Omit<PlayerSession, 'createdAt' | 'lastActive'>): Promise<PlayerSession> {
    const now = Date.now();
    const session: PlayerSession = {
      ...sessionData,
      createdAt: now,
      lastActive: now,
    };
    
    // Remove any existing sessions for this wallet
    this.sessions.forEach((existingSession, sessionId) => {
      if (existingSession.walletAddress === sessionData.walletAddress) {
        this.sessions.delete(sessionId);
      }
    });
    
    this.sessions.set(session.sessionId, session);
    return session;
  }

  async getSession(sessionId: string): Promise<PlayerSession | undefined> {
    const session = this.sessions.get(sessionId);
    if (!session) return undefined;
    
    // Check if session is expired
    if (Date.now() > session.expiresAt) {
      this.sessions.delete(sessionId);
      return undefined;
    }
    
    return session;
  }

  async getSessionByWallet(walletAddress: string): Promise<PlayerSession | undefined> {
    for (const session of this.sessions.values()) {
      if (session.walletAddress === walletAddress) {
        // Check if session is expired
        if (Date.now() > session.expiresAt) {
          this.sessions.delete(session.sessionId);
          return undefined;
        }
        return session;
      }
    }
    return undefined;
  }

  async updateSessionActivity(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.lastActive = Date.now();
    }
  }

  async deleteSession(sessionId: string): Promise<void> {
    this.sessions.delete(sessionId);
  }

  async cleanupExpiredSessions(): Promise<number> {
    const now = Date.now();
    let deletedCount = 0;
    
    for (const [sessionId, session] of this.sessions.entries()) {
      if (now > session.expiresAt) {
        this.sessions.delete(sessionId);
        deletedCount++;
      }
    }
    
    return deletedCount;
  }

  // Portal methods - stub implementations for MemStorage
  async getAllPortals(): Promise<Portal[]> {
    return [];
  }

  async getActivePortals(): Promise<Portal[]> {
    return [];
  }

  async getPortal(portalId: string): Promise<Portal | undefined> {
    return undefined;
  }

  async createPortal(portalData: CreatePortalData): Promise<Portal> {
    throw new Error('Portal creation not supported in memory storage');
  }

  async updatePortal(portalId: string, updates: UpdatePortalData): Promise<void> {
    throw new Error('Portal updates not supported in memory storage');
  }

  async deletePortal(portalId: string): Promise<void> {
    throw new Error('Portal deletion not supported in memory storage');
  }

  async logPortalUsage(portalId: string, accountId: string): Promise<void> {
    // No-op in memory storage
  }

  async incrementPortalUsage(portalId: string): Promise<void> {
    // No-op in memory storage
  }

  // Housing stubs - MemStorage doesn't support housing
  async findOrCreateHouse(accountId: string): Promise<House> {
    throw new Error('Housing not supported in memory storage');
  }

  async getHouse(accountId: string): Promise<House | undefined> {
    return undefined;
  }

  async getAllHouses(): Promise<House[]> {
    return [];
  }

  async updateHouseSettings(accountId: string, settings: UpdateHouseSettingsData): Promise<void> {
    throw new Error('Housing not supported in memory storage');
  }

  async getFurnitureCatalog(): Promise<FurnitureItem[]> {
    return [];
  }

  async getFurnitureCatalogByCategory(category: string): Promise<FurnitureItem[]> {
    return [];
  }

  async getFurnitureItem(furnitureId: string): Promise<FurnitureItem | undefined> {
    return undefined;
  }

  async getFurnitureInventory(accountId: string): Promise<Array<FurnitureInventoryItem & { furniture: FurnitureItem }>> {
    return [];
  }

  async purchaseFurniture(accountId: string, furnitureId: string, quantity: number): Promise<{ success: boolean; currentXP: number; message?: string }> {
    throw new Error('Furniture purchase not supported in memory storage');
  }

  async getHouseLayout(houseId: string): Promise<Array<PlacedFurniture & { furniture: FurnitureItem }>> {
    return [];
  }

  async updateHouseLayout(houseId: string, accountId: string, items: UpdateHouseLayoutData['items']): Promise<void> {
    throw new Error('House layout updates not supported in memory storage');
  }

  async clearHouseLayout(houseId: string): Promise<void> {
    throw new Error('House layout clearing not supported in memory storage');
  }

  async addGuestbookEntry(houseId: string, visitorAccountId: string, message: string): Promise<void> {
    throw new Error('Guestbook not supported in memory storage');
  }

  async getGuestbookEntries(houseId: string, limit?: number): Promise<HouseGuestbookDB[]> {
    return [];
  }
}


export class DatabaseStorage implements IStorage {
  private memoryAdminNonces?: Map<string, { nonce: string; expiresAt: number }>;
  private advancementMutex: Promise<any> = Promise.resolve(); // Mutex for atomic song advancement

  // Account management methods for DatabaseStorage
  async findOrCreateAccount(walletAddress: string): Promise<AccountDB> {
    try {
      // First try to find existing account
      const [existing] = await db.select()
        .from(accounts)
        .where(eq(accounts.walletAddress, walletAddress));
      
      if (existing) {
        return existing;
      }
      
      // Create new account if not found
      const [newAccount] = await db.insert(accounts)
        .values({ walletAddress })
        .returning();
      
      // Initialize XP record for new account
      await db.insert(xpTotals)
        .values({ accountId: newAccount.id, total: 0 })
        .onConflictDoNothing();
      
      return newAccount;
    } catch (error) {
      console.error('Error finding or creating account:', error);
      throw error;
    }
  }

  async getAccountByWallet(walletAddress: string): Promise<AccountDB | undefined> {
    try {
      const [account] = await db.select()
        .from(accounts)
        .where(eq(accounts.walletAddress, walletAddress));
      return account;
    } catch (error) {
      console.error('Error getting account by wallet:', error);
      return undefined;
    }
  }

  async getAccountById(accountId: string): Promise<AccountDB | undefined> {
    try {
      const [account] = await db.select()
        .from(accounts)
        .where(eq(accounts.id, accountId));
      return account;
    } catch (error) {
      console.error('Error getting account by ID:', error);
      return undefined;
    }
  }

  async addPlayer(player: Player): Promise<void> {
    try {
      await db.insert(players).values({
        id: player.id,
        walletAddress: player.walletAddress,
        signature: player.signature,
        displayName: player.displayName,
        positionX: player.position.x,
        positionY: player.position.y,
        color: player.color,
        connected: player.connected,
        isGuest: player.isGuest,
      }).onConflictDoUpdate({
        target: players.id,
        set: {
          walletAddress: player.walletAddress,
          signature: player.signature,
          displayName: player.displayName,
          positionX: player.position.x,
          positionY: player.position.y,
          color: player.color,
          connected: player.connected,
          isGuest: player.isGuest,
          lastActive: new Date(),
        }
      });
    } catch (error) {
      console.error('Error adding player:', error);
      throw error;
    }
  }

  async removePlayer(playerId: string): Promise<void> {
    try {
      await db.update(players)
        .set({ connected: false })
        .where(eq(players.id, playerId));
    } catch (error) {
      console.error('Error removing player:', error);
    }
  }

  async updatePlayerPosition(playerId: string, position: { x: number; y: number }): Promise<void> {
    try {
      await db.update(players)
        .set({
          positionX: position.x,
          positionY: position.y,
          lastActive: new Date(),
        })
        .where(eq(players.id, playerId));
    } catch (error) {
      console.error('Error updating player position:', error);
    }
  }

  async updatePlayerActivity(playerId: string): Promise<void> {
    try {
      await db.update(players)
        .set({ lastActive: new Date() })
        .where(eq(players.id, playerId));
    } catch (error) {
      console.error('Error updating player activity:', error);
    }
  }

  async getPlayer(playerId: string): Promise<Player | undefined> {
    try {
      const [dbPlayer] = await db.select()
        .from(players)
        .where(eq(players.id, playerId));
      
      if (!dbPlayer) return undefined;
      
      return {
        id: dbPlayer.id,
        walletAddress: dbPlayer.walletAddress || undefined,
        signature: dbPlayer.signature || undefined,
        displayName: dbPlayer.displayName,
        position: { x: dbPlayer.positionX, y: dbPlayer.positionY },
        color: dbPlayer.color,
        connected: dbPlayer.connected,
        isGuest: dbPlayer.isGuest,
        lastActive: dbPlayer.lastActive.getTime(),
      };
    } catch (error) {
      console.error('Error getting player:', error);
      return undefined;
    }
  }

  async getAllPlayers(): Promise<Player[]> {
    try {
      const dbPlayers = await db.select().from(players);
      return dbPlayers.map(dbPlayer => ({
        id: dbPlayer.id,
        walletAddress: dbPlayer.walletAddress || undefined,
        signature: dbPlayer.signature || undefined,
        displayName: dbPlayer.displayName,
        position: { x: dbPlayer.positionX, y: dbPlayer.positionY },
        color: dbPlayer.color,
        connected: dbPlayer.connected,
        isGuest: dbPlayer.isGuest,
        lastActive: dbPlayer.lastActive.getTime(),
      }));
    } catch (error) {
      console.error('Error getting all players:', error);
      return [];
    }
  }

  async getConnectedPlayers(): Promise<Player[]> {
    try {
      const HEARTBEAT_TTL = 30000; // 30 seconds
      const now = Date.now();
      
      // First mark stale players as disconnected
      await db.update(players)
        .set({ connected: false })
        .where(
          and(
            eq(players.connected, true),
            sql`${players.lastActive} < ${new Date(now - HEARTBEAT_TTL)}`
          )
        );
      
      // Get truly connected players (connected=true AND recent lastActive)
      const dbPlayers = await db.select()
        .from(players)
        .where(
          and(
            eq(players.connected, true),
            sql`${players.lastActive} >= ${new Date(now - HEARTBEAT_TTL)}`
          )
        );
      
      return dbPlayers.map(dbPlayer => ({
        id: dbPlayer.id,
        walletAddress: dbPlayer.walletAddress!,
        walletType: (dbPlayer.isGuest ? 'embedded' : 'external') as 'embedded' | 'external',
        signature: dbPlayer.signature || undefined,
        displayName: dbPlayer.displayName,
        position: { x: dbPlayer.positionX, y: dbPlayer.positionY },
        color: dbPlayer.color,
        connected: dbPlayer.connected,
        isGuest: dbPlayer.isGuest || undefined,
        lastActive: dbPlayer.lastActive.getTime(),
      }));
    } catch (error) {
      console.error('Error getting connected players:', error);
      return [];
    }
  }

  async addChatMessage(message: ChatMessage): Promise<void> {
    try {
      await db.insert(chatMessages).values({
        id: message.id,
        playerId: message.playerId,
        walletAddress: message.walletAddress,
        displayName: message.displayName,
        message: message.message,
      });
    } catch (error) {
      console.error('Error adding chat message:', error);
      throw error;
    }
  }

  async getChatHistory(): Promise<ChatMessage[]> {
    try {
      const dbMessages = await db.select()
        .from(chatMessages)
        .orderBy(desc(chatMessages.timestamp));
      
      return dbMessages.reverse().map(dbMessage => ({
        id: dbMessage.id,
        playerId: dbMessage.playerId,
        walletAddress: dbMessage.walletAddress || undefined,
        displayName: dbMessage.displayName,
        message: dbMessage.message,
        timestamp: dbMessage.timestamp.getTime(),
      }));
    } catch (error) {
      console.error('Error getting chat history:', error);
      return [];
    }
  }

  async checkRateLimit(playerId: string, type: 'chat' | 'auth'): Promise<boolean> {
    try {
      const now = new Date();
      const [rateLimit] = await db.select()
        .from(rateLimits)
        .where(eq(rateLimits.playerId, playerId));
      
      if (!rateLimit) {
        return true; // No previous activity, allow
      }
      
      if (type === 'chat') {
        // Allow 1 message per 2 seconds, max 5 in 10 seconds
        const timeSinceLastMessage = rateLimit.lastMessage 
          ? now.getTime() - rateLimit.lastMessage.getTime() 
          : Infinity;
        
        if (timeSinceLastMessage < 2000) return false;
        
        // Reset count if more than 10 seconds passed
        const resetThreshold = new Date(now.getTime() - 10000);
        if (!rateLimit.lastMessage || rateLimit.lastMessage < resetThreshold) {
          return true;
        }
        
        return rateLimit.messageCount < 5;
      } else {
        // Auth: allow 1 attempt per 5 seconds
        const timeSinceLastAuth = rateLimit.lastAuth 
          ? now.getTime() - rateLimit.lastAuth.getTime() 
          : Infinity;
        
        return timeSinceLastAuth >= 5000;
      }
    } catch (error) {
      console.error('Error checking rate limit:', error);
      return true; // Allow on error to avoid blocking users
    }
  }

  async updateRateLimit(playerId: string, type: 'chat' | 'auth'): Promise<void> {
    try {
      const now = new Date();
      const [existing] = await db.select()
        .from(rateLimits)
        .where(eq(rateLimits.playerId, playerId));
      
      if (existing) {
        const updates: any = {};
        
        if (type === 'chat') {
          // Reset count if more than 10 seconds passed
          const resetThreshold = new Date(now.getTime() - 10000);
          const shouldReset = !existing.lastMessage || existing.lastMessage < resetThreshold;
          
          updates.lastMessage = now;
          updates.messageCount = shouldReset ? 1 : existing.messageCount + 1;
        } else {
          updates.lastAuth = now;
          updates.authCount = existing.authCount + 1;
        }
        
        await db.update(rateLimits)
          .set(updates)
          .where(eq(rateLimits.playerId, playerId));
      } else {
        // Create new rate limit record
        await db.insert(rateLimits).values({
          playerId,
          lastMessage: type === 'chat' ? now : null,
          messageCount: type === 'chat' ? 1 : 0,
          lastAuth: type === 'auth' ? now : null,
          authCount: type === 'auth' ? 1 : 0,
        });
      }
    } catch (error) {
      console.error('Error updating rate limit:', error);
    }
  }

  // Jukebox methods for DatabaseStorage
  async addToJukeboxQueue(song: JukeboxSong): Promise<void> {
    try {
      await db.insert(jukeboxQueue).values({
        id: song.id,
        youtubeId: song.youtubeId,
        title: song.title,
        artist: song.artist,
        duration: song.duration,
        thumbnailUrl: song.thumbnailUrl,
        payerAddress: song.payerAddress,
        transactionHash: song.transactionHash,
        price: song.price,
        queuePosition: song.queuePosition,
        playedAt: song.playedAt ? new Date(song.playedAt) : null,
        status: song.status,
      });
    } catch (error) {
      console.error('Error adding song to queue:', error);
      throw error;
    }
  }

  async getJukeboxQueue(): Promise<JukeboxSong[]> {
    try {
      const dbSongs = await db.select()
        .from(jukeboxQueue)
        .where(eq(jukeboxQueue.status, 'pending'))
        .orderBy(asc(jukeboxQueue.queuePosition));
      
      return dbSongs.map(dbSong => ({
        id: dbSong.id,
        youtubeId: dbSong.youtubeId,
        title: dbSong.title,
        artist: dbSong.artist,
        duration: dbSong.duration,
        thumbnailUrl: dbSong.thumbnailUrl,
        payerAddress: dbSong.payerAddress,
        transactionHash: dbSong.transactionHash,
        price: dbSong.price,
        queuePosition: dbSong.queuePosition,
        playedAt: dbSong.playedAt ? dbSong.playedAt.getTime() : null,
        createdAt: dbSong.createdAt.getTime(),
        status: dbSong.status as 'pending' | 'playing' | 'completed' | 'skipped',
      }));
    } catch (error) {
      console.error('Error getting jukebox queue:', error);
      return [];
    }
  }

  async getCurrentSong(): Promise<JukeboxSong | null> {
    try {
      const [dbSong] = await db.select()
        .from(jukeboxQueue)
        .where(eq(jukeboxQueue.status, 'playing'));
      
      if (!dbSong) return null;
      
      return {
        id: dbSong.id,
        youtubeId: dbSong.youtubeId,
        title: dbSong.title,
        artist: dbSong.artist,
        duration: dbSong.duration,
        thumbnailUrl: dbSong.thumbnailUrl,
        payerAddress: dbSong.payerAddress,
        transactionHash: dbSong.transactionHash,
        price: dbSong.price,
        queuePosition: dbSong.queuePosition,
        playedAt: dbSong.playedAt ? dbSong.playedAt.getTime() : null,
        createdAt: dbSong.createdAt.getTime(),
        status: dbSong.status as 'pending' | 'playing' | 'completed' | 'skipped',
      };
    } catch (error) {
      console.error('Error getting current song:', error);
      return null;
    }
  }

  async getNextSongInQueue(): Promise<JukeboxSong | null> {
    try {
      const [dbSong] = await db.select()
        .from(jukeboxQueue)
        .where(eq(jukeboxQueue.status, 'pending'))
        .orderBy(asc(jukeboxQueue.queuePosition))
        .limit(1);
      
      if (!dbSong) return null;
      
      return {
        id: dbSong.id,
        youtubeId: dbSong.youtubeId,
        title: dbSong.title,
        artist: dbSong.artist,
        duration: dbSong.duration,
        thumbnailUrl: dbSong.thumbnailUrl,
        payerAddress: dbSong.payerAddress,
        transactionHash: dbSong.transactionHash,
        price: dbSong.price,
        queuePosition: dbSong.queuePosition,
        playedAt: dbSong.playedAt ? dbSong.playedAt.getTime() : null,
        createdAt: dbSong.createdAt.getTime(),
        status: dbSong.status as 'pending' | 'playing' | 'completed' | 'skipped',
      };
    } catch (error) {
      console.error('Error getting next song:', error);
      return null;
    }
  }

  async markSongAsPlaying(songId: string): Promise<void> {
    try {
      await db.update(jukeboxQueue)
        .set({ 
          status: 'playing', 
          playedAt: new Date() 
        })
        .where(eq(jukeboxQueue.id, songId));
    } catch (error) {
      console.error('Error marking song as playing:', error);
    }
  }

  async completeSong(songId: string): Promise<void> {
    try {
      // Get the song first
      const [song] = await db.select()
        .from(jukeboxQueue)
        .where(eq(jukeboxQueue.id, songId));
      
      if (song) {
        // Add to history
        await db.insert(jukeboxHistory).values({
          id: randomUUID(),
          youtubeId: song.youtubeId,
          title: song.title,
          artist: song.artist,
          duration: song.duration,
          payerAddress: song.payerAddress,
          transactionHash: song.transactionHash,
          price: song.price,
          playedAt: song.playedAt || new Date(),
          skipped: false,
          skipVotes: 0,
        });

        // Remove from queue
        await db.delete(jukeboxQueue)
          .where(eq(jukeboxQueue.id, songId));
      }
    } catch (error) {
      console.error('Error completing song:', error);
    }
  }

  // Atomic song advancement with mutex and transaction-based race condition protection  
  async advanceCurrentSong(expectedCurrentId: string): Promise<{
    success: boolean;
    nextSong: JukeboxSong | null;
    reason?: string;
  }> {
    // Use mutex for serialization but return the actual result
    const resultPromise = this.advancementMutex.then(async () => {
      try {
        // Use database transaction for true atomicity - single source of truth
        return await db.transaction(async (tx) => {
          // Get the current song that's playing within transaction
          const [currentSong] = await tx.select()
            .from(jukeboxQueue)
            .where(eq(jukeboxQueue.status, 'playing'));
          
          // If no current song, promote next song if available (consistent behavior)
          if (!currentSong) {
            const [nextSong] = await tx.select()
              .from(jukeboxQueue)
              .where(eq(jukeboxQueue.status, 'pending'))
              .orderBy(jukeboxQueue.queuePosition)
              .limit(1);
            if (nextSong) {
              console.log('🎵 Auto-start: Found next song to start:', nextSong.title, 'ID:', nextSong.id);
              const startTime = Date.now();
              const updateResult = await tx.update(jukeboxQueue)
                .set({ 
                  status: 'playing', 
                  playedAt: new Date(startTime) 
                })
                .where(eq(jukeboxQueue.id, nextSong.id));
              console.log('🎵 Auto-start: Update result:', updateResult);
              
              const [updatedNextSong] = await tx.select()
                .from(jukeboxQueue)
                .where(eq(jukeboxQueue.id, nextSong.id));
              console.log('🎵 Auto-start: Retrieved updated song:', updatedNextSong);
                
              return { 
                success: true, 
                nextSong: updatedNextSong || null, 
                reason: 'no_current_auto_started' 
              };
            }
            return { 
              success: true, 
              nextSong: null, 
              reason: 'no_current_song' 
            };
          }
          
          // If current song ID doesn't match expected, another client already advanced
          if (currentSong.id !== expectedCurrentId) {
            const [currentPlayingSong] = await tx.select()
              .from(jukeboxQueue)
              .where(eq(jukeboxQueue.status, 'playing'));
            return { 
              success: true, 
              nextSong: currentPlayingSong || null, 
              reason: 'already_advanced' 
            };
          }
          
          // Atomic complete current song with conditional update
          const completedRows = await tx.update(jukeboxQueue)
            .set({ 
              status: 'completed', 
              completedAt: new Date() 
            })
            .where(and(
              eq(jukeboxQueue.id, expectedCurrentId),
              eq(jukeboxQueue.status, 'playing')
            ));
          
          // If no rows were updated, another client already advanced  
          if (completedRows.rowCount === 0) {
            const [currentPlayingSong] = await tx.select()
              .from(jukeboxQueue)
              .where(eq(jukeboxQueue.status, 'playing'));
            return { 
              success: true, 
              nextSong: currentPlayingSong || null, 
              reason: 'already_advanced' 
            };
          }
          
          // Get next song and start it if exists (storage is single authority)
          const [nextSong] = await tx.select()
            .from(jukeboxQueue)
            .where(eq(jukeboxQueue.status, 'pending'))
            .orderBy(jukeboxQueue.queuePosition)
            .limit(1);
            
          if (nextSong) {
            const startTime = Date.now();
            await tx.update(jukeboxQueue)
              .set({ 
                status: 'playing', 
                playedAt: new Date(startTime) 
              })
              .where(eq(jukeboxQueue.id, nextSong.id));
              
            // Return updated song with playedAt timestamp
            const [updatedNextSong] = await tx.select()
              .from(jukeboxQueue)
              .where(eq(jukeboxQueue.id, nextSong.id));
              
            return { 
              success: true, 
              nextSong: updatedNextSong || null, 
              reason: 'advanced_to_next' 
            };
          }
          
          return { success: true, nextSong: null, reason: 'queue_empty' };
        });
      } catch (error) {
        console.error('Error advancing current song:', error);
        return { success: false, nextSong: null, reason: 'error' };
      }
    });
    
    // Update mutex chain for next operations but return the actual result
    this.advancementMutex = resultPromise.then(() => undefined);
    return resultPromise;
  }

  async skipSong(songId: string): Promise<void> {
    try {
      // Get the song first
      const [song] = await db.select()
        .from(jukeboxQueue)
        .where(eq(jukeboxQueue.id, songId));
      
      if (song) {
        // Add to history as skipped
        await db.insert(jukeboxHistory).values({
          id: randomUUID(),
          youtubeId: song.youtubeId,
          title: song.title,
          artist: song.artist,
          duration: song.duration,
          payerAddress: song.payerAddress,
          transactionHash: song.transactionHash,
          price: song.price,
          playedAt: new Date(),
          skipped: true,
          skipVotes: 0,
        });

        // Remove from queue
        await db.delete(jukeboxQueue)
          .where(eq(jukeboxQueue.id, songId));
      }
    } catch (error) {
      console.error('Error skipping song:', error);
    }
  }

  async removeFromQueue(songId: string): Promise<void> {
    try {
      await db.delete(jukeboxQueue)
        .where(eq(jukeboxQueue.id, songId));
    } catch (error) {
      console.error('Error removing song from queue:', error);
    }
  }

  async getJukeboxHistory(): Promise<JukeboxSong[]> {
    try {
      const dbHistory = await db.select()
        .from(jukeboxHistory)
        .orderBy(desc(jukeboxHistory.playedAt))
        .limit(50); // Only return last 50 songs
      
      return dbHistory.map(dbSong => ({
        id: dbSong.id,
        youtubeId: dbSong.youtubeId,
        title: dbSong.title,
        artist: dbSong.artist,
        duration: dbSong.duration,
        thumbnailUrl: '', // Not stored in history
        payerAddress: dbSong.payerAddress,
        transactionHash: dbSong.transactionHash,
        price: dbSong.price,
        queuePosition: 0, // Not relevant for history
        playedAt: dbSong.playedAt.getTime(),
        createdAt: dbSong.playedAt.getTime(), // Use playedAt as createdAt for history
        status: dbSong.skipped ? 'skipped' : 'completed',
      }));
    } catch (error) {
      console.error('Error getting jukebox history:', error);
      return [];
    }
  }

  // Idempotency protection for DatabaseStorage
  async isTransactionProcessed(transactionHash: string): Promise<boolean> {
    try {
      // Check both queue and history for this transaction
      const [queueEntry] = await db.select()
        .from(jukeboxQueue)
        .where(eq(jukeboxQueue.transactionHash, transactionHash))
        .limit(1);
      
      if (queueEntry) return true;
      
      const [historyEntry] = await db.select()
        .from(jukeboxHistory)
        .where(eq(jukeboxHistory.transactionHash, transactionHash))
        .limit(1);
      
      return !!historyEntry;
    } catch (error) {
      console.error('Error checking transaction processed:', error);
      return false; // Default to false to allow processing
    }
  }

  async markTransactionProcessed(transactionHash: string): Promise<void> {
    // For database storage, this is handled automatically by the unique constraint
    // on transactionHash in the jukeboxQueue table. No additional action needed.
  }

  // CRITICAL SECURITY: Database-backed admin nonce management with DoS protection
  async generateAdminNonce(adminAddress: string): Promise<{ nonce: string; expiresAt: number }> {
    const nonce = randomUUID();
    const expiresAt = Date.now() + (5 * 60 * 1000); // 5 minutes
    const expiresAtDate = new Date(expiresAt);
    const normalizedAddress = adminAddress.toLowerCase();
    
    try {
      // CRITICAL DoS PROTECTION: Delete ALL existing nonces for this admin (prevent flooding)
      await db.delete(adminNonces)
        .where(eq(adminNonces.adminAddress, normalizedAddress));
      
      // Clean up expired nonces from other admins
      await db.delete(adminNonces)
        .where(lt(adminNonces.expiresAt, new Date()));
      
      // Insert single new nonce for this admin (one active nonce per admin)
      await db.insert(adminNonces).values({
        id: randomUUID(),
        adminAddress: normalizedAddress,
        nonce,
        expiresAt: expiresAtDate
      });
      
      return { nonce, expiresAt };
    } catch (error) {
      console.error('Error generating admin nonce:', error);
      throw error;
    }
  }

  async validateAndConsumeAdminNonce(adminAddress: string, nonce: string): Promise<boolean> {
    try {
      // Atomic validate-and-consume: delete if valid and not expired
      const result = await db.delete(adminNonces)
        .where(and(
          eq(adminNonces.adminAddress, adminAddress.toLowerCase()),
          eq(adminNonces.nonce, nonce),
          gt(adminNonces.expiresAt, new Date())
        ));
      
      // Return true if exactly one row was deleted (nonce was valid and consumed)
      return result.rowCount === 1;
    } catch (error) {
      console.error('Error validating admin nonce:', error);
      return false;
    }
  }

  // XP management for DatabaseStorage (now account-based using xp_totals table)
  async addXP(accountId: string, amount: number, source?: string): Promise<number> {
    try {
      // Atomic UPSERT to avoid concurrency issues
      const [result] = await db.insert(xpTotals)
        .values({
          accountId,
          total: amount,
        })
        .onConflictDoUpdate({
          target: xpTotals.accountId,
          set: {
            total: sql`${xpTotals.total} + ${amount}`,
            lastUpdated: new Date(),
          }
        })
        .returning({ total: xpTotals.total });
      
      return result.total;
    } catch (error) {
      console.error('Error adding XP:', error);
      throw error;
    }
  }

  async getPlayerXP(accountId: string): Promise<number> {
    try {
      const [result] = await db.select()
        .from(xpTotals)
        .where(eq(xpTotals.accountId, accountId));

      return result ? result.total : 0;
    } catch (error) {
      console.error('Error getting player XP:', error);
      return 0;
    }
  }

  async getPlayerXPByWallet(walletAddress: string): Promise<number> {
    try {
      const account = await this.getAccountByWallet(walletAddress);
      if (!account) return 0;
      return this.getPlayerXP(account.id);
    } catch (error) {
      console.error('Error getting player XP by wallet:', error);
      return 0;
    }
  }

  // Session management methods for DatabaseStorage
  async createSession(sessionData: Omit<PlayerSession, 'createdAt' | 'lastActive'>): Promise<PlayerSession> {
    try {
      const now = new Date();
      
      // Remove any existing sessions for this wallet
      await db.delete(playerSessions)
        .where(eq(playerSessions.walletAddress, sessionData.walletAddress));
      
      const [newSession] = await db.insert(playerSessions)
        .values({
          sessionId: sessionData.sessionId,
          walletAddress: sessionData.walletAddress,
          signature: sessionData.signature,
          expiresAt: new Date(sessionData.expiresAt),
        })
        .returning();
      
      return {
        sessionId: newSession.sessionId,
        walletAddress: newSession.walletAddress,
        signature: newSession.signature,
        createdAt: newSession.createdAt.getTime(),
        lastActive: newSession.lastActive.getTime(),
        expiresAt: newSession.expiresAt.getTime(),
      };
    } catch (error) {
      console.error('Error creating session:', error);
      throw error;
    }
  }

  async getSession(sessionId: string): Promise<PlayerSession | undefined> {
    try {
      const [dbSession] = await db.select()
        .from(playerSessions)
        .where(and(
          eq(playerSessions.sessionId, sessionId),
          gt(playerSessions.expiresAt, new Date())
        ));
      
      if (!dbSession) return undefined;
      
      return {
        sessionId: dbSession.sessionId,
        walletAddress: dbSession.walletAddress,
        signature: dbSession.signature,
        createdAt: dbSession.createdAt.getTime(),
        lastActive: dbSession.lastActive.getTime(),
        expiresAt: dbSession.expiresAt.getTime(),
      };
    } catch (error) {
      console.error('Error getting session:', error);
      return undefined;
    }
  }

  async getSessionByWallet(walletAddress: string): Promise<PlayerSession | undefined> {
    try {
      const [dbSession] = await db.select()
        .from(playerSessions)
        .where(and(
          eq(playerSessions.walletAddress, walletAddress),
          gt(playerSessions.expiresAt, new Date())
        ));
      
      if (!dbSession) return undefined;
      
      return {
        sessionId: dbSession.sessionId,
        walletAddress: dbSession.walletAddress,
        signature: dbSession.signature,
        createdAt: dbSession.createdAt.getTime(),
        lastActive: dbSession.lastActive.getTime(),
        expiresAt: dbSession.expiresAt.getTime(),
      };
    } catch (error) {
      console.error('Error getting session by wallet:', error);
      return undefined;
    }
  }

  async updateSessionActivity(sessionId: string): Promise<void> {
    try {
      await db.update(playerSessions)
        .set({ lastActive: new Date() })
        .where(eq(playerSessions.sessionId, sessionId));
    } catch (error) {
      console.error('Error updating session activity:', error);
    }
  }

  async deleteSession(sessionId: string): Promise<void> {
    try {
      await db.delete(playerSessions)
        .where(eq(playerSessions.sessionId, sessionId));
    } catch (error) {
      console.error('Error deleting session:', error);
    }
  }

  async cleanupExpiredSessions(): Promise<number> {
    try {
      const result = await db.delete(playerSessions)
        .where(lt(playerSessions.expiresAt, new Date()));
      
      return result.rowCount || 0;
    } catch (error) {
      console.error('Error cleaning up expired sessions:', error);
      return 0;
    }
  }

  // Housing management methods for DatabaseStorage
  async findOrCreateHouse(accountId: string): Promise<House> {
    try {
      let [dbHouse] = await db.select()
        .from(houses)
        .where(eq(houses.accountId, accountId));
      
      if (!dbHouse) {
        // Find first available house slot (0-19)
        const existingHouses = await db.select({ houseSlot: houses.houseSlot })
          .from(houses)
          .where(sql`${houses.houseSlot} IS NOT NULL`);
        
        const occupiedSlots = new Set(existingHouses.map(h => h.houseSlot).filter(s => s !== null));
        let availableSlot: number | null = null;
        
        for (let i = 0; i < 20; i++) {
          if (!occupiedSlots.has(i)) {
            availableSlot = i;
            break;
          }
        }
        
        // If all 20 slots are taken, throw an error
        if (availableSlot === null) {
          throw new Error('HOUSES_FULL: All 20 house slots are currently occupied. Please try again later.');
        }
        
        // Create new house for account
        [dbHouse] = await db.insert(houses)
          .values({
            accountId,
            houseSlot: availableSlot,
            theme: 'default',
            privacy: 'public',
            floorType: 'floor_wood_planks',
            wallpaperType: 'wall_white_paint',
          })
          .returning();
      }
      
      return {
        id: dbHouse.id,
        accountId: dbHouse.accountId,
        houseSlot: dbHouse.houseSlot,
        theme: dbHouse.theme,
        privacy: dbHouse.privacy as 'public' | 'private' | 'friends',
        floorType: dbHouse.floorType,
        wallpaperType: dbHouse.wallpaperType,
        createdAt: dbHouse.createdAt.getTime(),
        lastUpdated: dbHouse.lastUpdated.getTime(),
      };
    } catch (error) {
      console.error('Error finding or creating house:', error);
      throw error;
    }
  }

  async getHouse(accountId: string): Promise<House | undefined> {
    try {
      const [dbHouse] = await db.select()
        .from(houses)
        .where(eq(houses.accountId, accountId));
      
      if (!dbHouse) return undefined;
      
      return {
        id: dbHouse.id,
        accountId: dbHouse.accountId,
        houseSlot: dbHouse.houseSlot,
        theme: dbHouse.theme,
        privacy: dbHouse.privacy as 'public' | 'private' | 'friends',
        floorType: dbHouse.floorType,
        wallpaperType: dbHouse.wallpaperType,
        createdAt: dbHouse.createdAt.getTime(),
        lastUpdated: dbHouse.lastUpdated.getTime(),
      };
    } catch (error) {
      console.error('Error getting house:', error);
      return undefined;
    }
  }

  async getAllHouses(): Promise<House[]> {
    try {
      const dbHouses = await db.select().from(houses);
      
      return dbHouses.map(dbHouse => ({
        id: dbHouse.id,
        accountId: dbHouse.accountId,
        houseSlot: dbHouse.houseSlot,
        theme: dbHouse.theme,
        privacy: dbHouse.privacy as 'public' | 'private' | 'friends',
        floorType: dbHouse.floorType,
        wallpaperType: dbHouse.wallpaperType,
        createdAt: dbHouse.createdAt.getTime(),
        lastUpdated: dbHouse.lastUpdated.getTime(),
      }));
    } catch (error) {
      console.error('Error getting all houses:', error);
      return [];
    }
  }

  async updateHouseSettings(accountId: string, settings: UpdateHouseSettingsData): Promise<void> {
    try {
      const updates: any = { lastUpdated: new Date() };
      if (settings.theme !== undefined) updates.theme = settings.theme;
      if (settings.privacy !== undefined) updates.privacy = settings.privacy;
      if (settings.floorType !== undefined) updates.floorType = settings.floorType;
      if (settings.wallpaperType !== undefined) updates.wallpaperType = settings.wallpaperType;
      
      await db.update(houses)
        .set(updates)
        .where(eq(houses.accountId, accountId));
    } catch (error) {
      console.error('Error updating house settings:', error);
      throw error;
    }
  }

  // Furniture catalog methods
  async getFurnitureCatalog(): Promise<FurnitureItem[]> {
    try {
      const items = await db.select().from(furnitureCatalog);
      
      return items.map(item => ({
        id: item.id,
        name: item.name,
        category: item.category,
        xpCost: item.xpCost,
        width: item.width,
        height: item.height,
        color: item.color,
        isInteractive: item.isInteractive,
        interactionType: item.interactionType,
        description: item.description,
        spriteData: item.spriteData,
      }));
    } catch (error) {
      console.error('Error getting furniture catalog:', error);
      return [];
    }
  }

  async getFurnitureCatalogByCategory(category: string): Promise<FurnitureItem[]> {
    try {
      const items = await db.select()
        .from(furnitureCatalog)
        .where(eq(furnitureCatalog.category, category));
      
      return items.map(item => ({
        id: item.id,
        name: item.name,
        category: item.category,
        xpCost: item.xpCost,
        width: item.width,
        height: item.height,
        color: item.color,
        isInteractive: item.isInteractive,
        interactionType: item.interactionType,
        description: item.description,
        spriteData: item.spriteData,
      }));
    } catch (error) {
      console.error('Error getting furniture catalog by category:', error);
      return [];
    }
  }

  async getFurnitureItem(furnitureId: string): Promise<FurnitureItem | undefined> {
    try {
      const [item] = await db.select()
        .from(furnitureCatalog)
        .where(eq(furnitureCatalog.id, furnitureId));
      
      if (!item) return undefined;
      
      return {
        id: item.id,
        name: item.name,
        category: item.category,
        xpCost: item.xpCost,
        width: item.width,
        height: item.height,
        color: item.color,
        isInteractive: item.isInteractive,
        interactionType: item.interactionType,
        description: item.description,
        spriteData: item.spriteData,
      };
    } catch (error) {
      console.error('Error getting furniture item:', error);
      return undefined;
    }
  }

  // Furniture inventory methods
  async getFurnitureInventory(accountId: string): Promise<Array<FurnitureInventoryItem & { furniture: FurnitureItem }>> {
    try {
      const items = await db.select()
        .from(furnitureInventory)
        .innerJoin(furnitureCatalog, eq(furnitureInventory.furnitureId, furnitureCatalog.id))
        .where(eq(furnitureInventory.accountId, accountId));
      
      return items.map(({ furniture_inventory, furniture_catalog }) => ({
        id: furniture_inventory.id,
        accountId: furniture_inventory.accountId,
        furnitureId: furniture_inventory.furnitureId,
        quantity: furniture_inventory.quantity,
        purchasedAt: furniture_inventory.purchasedAt.getTime(),
        furniture: {
          id: furniture_catalog.id,
          name: furniture_catalog.name,
          category: furniture_catalog.category,
          xpCost: furniture_catalog.xpCost,
          width: furniture_catalog.width,
          height: furniture_catalog.height,
          color: furniture_catalog.color,
          isInteractive: furniture_catalog.isInteractive,
          interactionType: furniture_catalog.interactionType,
          description: furniture_catalog.description,
          spriteData: furniture_catalog.spriteData,
        },
      }));
    } catch (error) {
      console.error('Error getting furniture inventory:', error);
      return [];
    }
  }

  async purchaseFurniture(accountId: string, furnitureId: string, quantity: number): Promise<{ success: boolean; currentXP: number; message?: string }> {
    try {
      // Get furniture item details
      const furniture = await this.getFurnitureItem(furnitureId);
      if (!furniture) {
        return { success: false, currentXP: 0, message: 'Furniture item not found' };
      }
      
      // Get player's current XP
      const currentXP = await this.getPlayerXP(accountId);
      const totalCost = furniture.xpCost * quantity;
      
      // Check if player has enough XP
      if (currentXP < totalCost) {
        return { success: false, currentXP, message: `Not enough XP. Need ${totalCost} XP, have ${currentXP} XP` };
      }
      
      // Deduct XP
      const newXP = await db.update(xpTotals)
        .set({
          total: sql`${xpTotals.total} - ${totalCost}`,
          lastUpdated: new Date(),
        })
        .where(eq(xpTotals.accountId, accountId))
        .returning({ total: xpTotals.total });
      
      // Add to inventory (UPSERT)
      await db.insert(furnitureInventory)
        .values({
          accountId,
          furnitureId,
          quantity,
        })
        .onConflictDoUpdate({
          target: [furnitureInventory.accountId, furnitureInventory.furnitureId],
          set: {
            quantity: sql`${furnitureInventory.quantity} + ${quantity}`,
          },
        });
      
      return { success: true, currentXP: newXP[0].total };
    } catch (error) {
      console.error('Error purchasing furniture:', error);
      return { success: false, currentXP: 0, message: 'Purchase failed due to server error' };
    }
  }

  // House layout methods
  async getHouseLayout(houseId: string): Promise<Array<PlacedFurniture & { furniture: FurnitureItem }>> {
    try {
      const items = await db.select()
        .from(houseLayouts)
        .innerJoin(furnitureCatalog, eq(houseLayouts.furnitureId, furnitureCatalog.id))
        .where(eq(houseLayouts.houseId, houseId))
        .orderBy(asc(houseLayouts.zIndex));
      
      return items.map(({ house_layouts, furniture_catalog }) => ({
        id: house_layouts.id,
        houseId: house_layouts.houseId,
        furnitureId: house_layouts.furnitureId,
        x: house_layouts.x,
        y: house_layouts.y,
        rotation: house_layouts.rotation,
        zIndex: house_layouts.zIndex,
        placedAt: house_layouts.placedAt.getTime(),
        furniture: {
          id: furniture_catalog.id,
          name: furniture_catalog.name,
          category: furniture_catalog.category,
          xpCost: furniture_catalog.xpCost,
          width: furniture_catalog.width,
          height: furniture_catalog.height,
          color: furniture_catalog.color,
          isInteractive: furniture_catalog.isInteractive,
          interactionType: furniture_catalog.interactionType,
          description: furniture_catalog.description,
          spriteData: furniture_catalog.spriteData,
        },
      }));
    } catch (error) {
      console.error('Error getting house layout:', error);
      return [];
    }
  }

  async updateHouseLayout(houseId: string, accountId: string, items: UpdateHouseLayoutData['items']): Promise<void> {
    try {
      // First verify the house belongs to this account
      const [house] = await db.select()
        .from(houses)
        .where(and(
          eq(houses.id, houseId),
          eq(houses.accountId, accountId)
        ));
      
      if (!house) {
        throw new Error('House not found or unauthorized');
      }
      
      // Clear existing layout
      await db.delete(houseLayouts)
        .where(eq(houseLayouts.houseId, houseId));
      
      // Insert new layout items
      if (items.length > 0) {
        await db.insert(houseLayouts)
          .values(items.map(item => ({
            houseId,
            furnitureId: item.furnitureId,
            x: item.x,
            y: item.y,
            rotation: item.rotation,
            zIndex: item.zIndex,
          })));
      }
      
      // Update house lastUpdated timestamp
      await db.update(houses)
        .set({ lastUpdated: new Date() })
        .where(eq(houses.id, houseId));
    } catch (error) {
      console.error('Error updating house layout:', error);
      throw error;
    }
  }

  async clearHouseLayout(houseId: string): Promise<void> {
    try {
      await db.delete(houseLayouts)
        .where(eq(houseLayouts.houseId, houseId));
    } catch (error) {
      console.error('Error clearing house layout:', error);
      throw error;
    }
  }

  // Guestbook methods
  async addGuestbookEntry(houseId: string, visitorAccountId: string, message: string): Promise<void> {
    try {
      await db.insert(houseGuestbook)
        .values({
          houseId,
          visitorAccountId,
          message,
        });
    } catch (error) {
      console.error('Error adding guestbook entry:', error);
      throw error;
    }
  }

  async getGuestbookEntries(houseId: string, limit: number = 20): Promise<HouseGuestbookDB[]> {
    try {
      const entries = await db.select()
        .from(houseGuestbook)
        .where(eq(houseGuestbook.houseId, houseId))
        .orderBy(desc(houseGuestbook.createdAt))
        .limit(limit);
      
      return entries;
    } catch (error) {
      console.error('Error getting guestbook entries:', error);
      return [];
    }
  }

  // Portal methods
  async getAllPortals(): Promise<Portal[]> {
    try {
      const portalRows = await db.select().from(portals);
      return portalRows.map(row => ({
        ...row,
        createdAt: row.createdAt.getTime(),
        lastUsed: row.lastUsed?.getTime() || null,
      }));
    } catch (error) {
      console.error('Error getting all portals:', error);
      return [];
    }
  }

  async getActivePortals(): Promise<Portal[]> {
    try {
      const portalRows = await db.select()
        .from(portals)
        .where(eq(portals.active, true));
      return portalRows.map(row => ({
        ...row,
        createdAt: row.createdAt.getTime(),
        lastUsed: row.lastUsed?.getTime() || null,
      }));
    } catch (error) {
      console.error('Error getting active portals:', error);
      return [];
    }
  }

  async getPortal(portalId: string): Promise<Portal | undefined> {
    try {
      const [portal] = await db.select()
        .from(portals)
        .where(eq(portals.id, portalId));
      
      if (!portal) return undefined;
      
      return {
        ...portal,
        createdAt: portal.createdAt.getTime(),
        lastUsed: portal.lastUsed?.getTime() || null,
      };
    } catch (error) {
      console.error('Error getting portal:', error);
      return undefined;
    }
  }

  async createPortal(portalData: CreatePortalData): Promise<Portal> {
    try {
      const [portal] = await db.insert(portals)
        .values(portalData)
        .returning();
      
      return {
        ...portal,
        createdAt: portal.createdAt.getTime(),
        lastUsed: portal.lastUsed?.getTime() || null,
      };
    } catch (error) {
      console.error('Error creating portal:', error);
      throw error;
    }
  }

  async updatePortal(portalId: string, updates: UpdatePortalData): Promise<void> {
    try {
      await db.update(portals)
        .set(updates)
        .where(eq(portals.id, portalId));
    } catch (error) {
      console.error('Error updating portal:', error);
      throw error;
    }
  }

  async deletePortal(portalId: string): Promise<void> {
    try {
      // Delete usage logs first (foreign key constraint)
      await db.delete(portalUsageLogs)
        .where(eq(portalUsageLogs.portalId, portalId));
      
      // Delete portal
      await db.delete(portals)
        .where(eq(portals.id, portalId));
    } catch (error) {
      console.error('Error deleting portal:', error);
      throw error;
    }
  }

  async logPortalUsage(portalId: string, accountId: string): Promise<void> {
    try {
      await db.insert(portalUsageLogs)
        .values({
          portalId,
          accountId,
        });
    } catch (error) {
      console.error('Error logging portal usage:', error);
      // Don't throw - usage logging is not critical
    }
  }

  async incrementPortalUsage(portalId: string): Promise<void> {
    try {
      await db.update(portals)
        .set({
          usageCount: sql`${portals.usageCount} + 1`,
          lastUsed: new Date(),
        })
        .where(eq(portals.id, portalId));
    } catch (error) {
      console.error('Error incrementing portal usage:', error);
      // Don't throw - usage tracking is not critical
    }
  }
}

export const storage = new DatabaseStorage();
