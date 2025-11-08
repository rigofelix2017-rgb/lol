import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { ethers } from "ethers";
import { storage } from "./storage";
import { 
  ClientMessage, 
  ServerMessage, 
  Player, 
  ChatMessage,
  connectAccountSchema,
  moveSchema,
  chatSchema,
  ringBlastSchema,
  addSongToQueueSchema,
  JukeboxSong,
  purchaseFurnitureSchema,
  updateHouseLayoutSchema,
  updateHouseSettingsSchema,
  addGuestbookEntrySchema,
  furnitureCategorySchema
} from "@shared/schema";
import { CHAT, JUKEBOX, ADMIN_WALLETS } from "@shared/constants";
import { randomUUID, createHash } from "crypto";
import { searchYouTubeVideos, youtubeAPI } from "./youtube";
import { verifyJukeboxPayment, getJukeboxPrice, jukeboxContract } from "./jukebox-contract";

// Generate deterministic color from wallet address
function generatePlayerColor(walletAddress: string): string {
  const colors = ['#FF6B6B', '#4DABF7', '#B197FC', '#FFB347', '#00FFFF', '#51CF66', '#FF8CC8', '#FFE066'];
  const hash = parseInt(walletAddress.slice(2, 8), 16);
  return colors[hash % colors.length];
}

// Generate nonce for wallet authentication
function generateAccountNonce(): string {
  return `auth_${Date.now()}`;
}

// Generate display name from wallet address
function generateDisplayName(walletAddress: string): string {
  return `${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}`;
}

// Verify wallet signature - handles both Coinbase embedded wallet and traditional ECDSA signatures
function verifyWalletSignature(address: string, nonceOrMessage: string, signature: string): boolean {
  // Case 1: Coinbase CDP embedded wallet signatures
  // Format: coinbase_XXXXXX_timestamp with nonce: coinbase_auth_timestamp
  if (signature.startsWith('coinbase_') && nonceOrMessage.startsWith('coinbase_auth_')) {
    // Parse signature components
    const signatureParts = signature.split('_');
    if (signatureParts.length !== 3 || signatureParts[0] !== 'coinbase') {
      return false;
    }
    
    const addressSnippet = signatureParts[1];
    const signatureTimestamp = parseInt(signatureParts[2]);
    
    // Parse nonce timestamp
    const nonceParts = nonceOrMessage.split('_');
    if (nonceParts.length !== 3 || nonceParts[0] !== 'coinbase' || nonceParts[1] !== 'auth') {
      return false;
    }
    
    const nonceTimestamp = parseInt(nonceParts[2]);
    
    // Verify wallet address snippet matches
    const expectedSnippet = address.slice(2, 8).toLowerCase();
    if (addressSnippet.toLowerCase() !== expectedSnippet) {
      return false;
    }
    
    // Verify both timestamps are valid numbers
    if (isNaN(signatureTimestamp) || isNaN(nonceTimestamp)) {
      return false;
    }
    
    // Verify timestamps are recent (within 5 minutes)
    const now = Date.now();
    const fiveMinutes = 5 * 60 * 1000;
    if (now - signatureTimestamp > fiveMinutes || now - nonceTimestamp > fiveMinutes) {
      return false;
    }
    
    // Verify signature and nonce timestamps are close to each other (within 10 seconds)
    // This prevents reusing old nonces with new signatures
    if (Math.abs(signatureTimestamp - nonceTimestamp) > 10000) {
      return false;
    }
    
    return true;
  }
  
  // Case 2: Traditional ECDSA signatures (for external wallets, admin wallets)
  try {
    // Verify the signature using ethers.js
    const recoveredAddress = ethers.verifyMessage(nonceOrMessage, signature);
    const isValid = recoveredAddress.toLowerCase() === address.toLowerCase();
    
    if (isValid) {
      console.log(`✅ Valid ECDSA signature verified for ${address.slice(0, 10)}...`);
    } else {
      console.warn(`⚠️ Invalid ECDSA signature: expected ${address}, got ${recoveredAddress}`);
    }
    
    return isValid;
  } catch (error) {
    console.error('❌ Error verifying ECDSA signature:', error);
    return false;
  }
}

// Check if nonce is valid (within 2 minutes)
function isValidNonce(message: string): boolean {
  const match = message.match(/Sign to verify wallet ownership: (\d+)/);
  if (!match) return false;
  
  const timestamp = parseInt(match[1]);
  const now = Date.now();
  return (now - timestamp) <= 120000; // 2 minutes
}

// Typed WebSocket helper to enforce ServerMessage union
function sendMessage(ws: WebSocket, message: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    try {
      ws.send(JSON.stringify(message));
    } catch (error) {
      console.error('❌ Failed to serialize WebSocket message:', error);
      console.error('❌ Message content:', message);
      // Send a simple error message instead
      ws.send(JSON.stringify({
        type: 'error',
        data: { code: 'SERIALIZATION_ERROR', message: 'Failed to send message' }
      }));
    }
  }
}

// Helper for error messages (most common message type)
function sendError(ws: WebSocket, code: string, message: string): void {
  sendMessage(ws, {
    type: 'error',
    data: { code, message }
  });
}

export async function registerRoutes(app: Express): Promise<{ server: Server; broadcast: (message: ServerMessage, exclude?: string) => void }> {
  const httpServer = createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  // Store WebSocket connections (keyed by accountId)
  const connections = new Map<string, WebSocket>();
  
  // Typed broadcast function for WebSocket messages
  function broadcast(message: ServerMessage, exclude?: string): void {
    connections.forEach((ws, accountId) => {
      if (accountId !== exclude && ws.readyState === WebSocket.OPEN) {
        sendMessage(ws, message);
      }
    });
  }

  // HTTP API Routes for Session Management
  
  // Login endpoint - creates session after successful wallet authentication
  app.post('/api/session/login', async (req, res) => {
    try {
      const { walletAddress, signature, nonce } = req.body;
      
      // Validate input format
      const validation = connectAccountSchema.safeParse({ walletAddress, signature, nonce });
      if (!validation.success) {
        return res.status(400).json({ error: 'Invalid request format' });
      }
      
      // Verify signature (same validation as WebSocket)
      if (!verifyWalletSignature(walletAddress, nonce, signature)) {
        return res.status(401).json({ error: 'Invalid signature' });
      }
      
      // Create session in storage
      const { createPlayerSession } = await import('./session-utils');
      const session = await createPlayerSession(
        walletAddress,
        signature
      );
      
      // Set session in express-session
      (req.session as any).user = {
        sessionId: session.sessionId,
        walletAddress: session.walletAddress
      };
      
      await new Promise<void>((resolve, reject) => {
        req.session.save((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      
      res.json({ 
        success: true,
        sessionId: session.sessionId,
        walletAddress: session.walletAddress
      });
      
    } catch (error) {
      console.error('Session login error:', error);
      res.status(500).json({ error: 'Failed to create session' });
    }
  });
  
  // Check current session
  app.get('/api/session/me', async (req, res) => {
    try {
      const sessionUser = (req.session as any).user;
      if (!sessionUser) {
        return res.status(401).json({ error: 'No active session' });
      }
      
      // Validate session is still valid
      const { validateAndRefreshSession } = await import('./session-utils');
      const session = await validateAndRefreshSession(sessionUser.sessionId);
      
      if (!session) {
        // Clear invalid session
        req.session.destroy((err) => {
          if (err) console.error('Error destroying session:', err);
        });
        return res.status(401).json({ error: 'Session expired' });
      }
      
      res.json({
        sessionId: session.sessionId,
        walletAddress: session.walletAddress,
        lastActive: session.lastActive
      });
      
    } catch (error) {
      console.error('Session check error:', error);
      res.status(500).json({ error: 'Failed to check session' });
    }
  });

  // Check if wallet address is new user (for onboarding flow)
  app.get('/api/wallet/is-new/:address', async (req, res) => {
    try {
      const { address } = req.params;
      
      if (!address || !/^0x[a-fA-F0-9]{40}$/.test(address)) {
        return res.status(400).json({ error: 'Valid wallet address is required' });
      }
      
      // Check if account exists in database
      const account = await storage.getAccountByWallet(address);
      const isNewUser = !account;
      
      res.json({ 
        isNewUser,
        walletAddress: address
      });
      
    } catch (error) {
      console.error('Error checking wallet status:', error);
      res.status(500).json({ error: 'Failed to check wallet status' });
    }
  });
  
  // Logout endpoint
  app.delete('/api/session', async (req, res) => {
    try {
      const sessionUser = (req.session as any).user;
      if (sessionUser) {
        // Delete session from storage
        const { storage } = await import('./storage');
        await storage.deleteSession(sessionUser.sessionId);
      }
      
      // Destroy express session
      req.session.destroy((err) => {
        if (err) {
          console.error('Error destroying session:', err);
          return res.status(500).json({ error: 'Failed to logout' });
        }
        res.json({ success: true });
      });
      
    } catch (error) {
      console.error('Session logout error:', error);
      res.status(500).json({ error: 'Failed to logout' });
    }
  });

  // HTTP API Routes for Jukebox
  
  // Get player XP
  app.get('/api/inventory/:walletAddress/xp', async (req, res) => {
    try {
      const { walletAddress } = req.params;
      
      if (!walletAddress || !/^0x[a-fA-F0-9]{40}$/.test(walletAddress)) {
        return res.status(400).json({ error: 'Valid wallet address is required' });
      }
      
      const xp = await storage.getPlayerXPByWallet(walletAddress);
      res.json({ walletAddress, xp });
    } catch (error) {
      console.error('Error getting player XP:', error);
      res.status(500).json({ error: 'Failed to get player XP' });
    }
  });
  
  // Search YouTube videos
  app.get('/api/jukebox/search', async (req, res) => {
    try {
      const { query } = req.query;
      if (!query || typeof query !== 'string') {
        return res.status(400).json({ error: 'Query parameter is required' });
      }
      
      const videos = await searchYouTubeVideos(query);
      res.json(videos);
    } catch (error) {
      console.error('Error searching YouTube:', error);
      res.status(500).json({ error: 'Failed to search videos' });
    }
  });

  // Get current jukebox price
  app.get('/api/jukebox/price', async (req, res) => {
    try {
      const price = await getJukeboxPrice();
      res.json({ price: price.toString() });
    } catch (error) {
      console.error('Error getting jukebox price:', error);
      res.status(500).json({ error: 'Failed to get price' });
    }
  });

  // Add song to queue (with enhanced security verification)
  app.post('/api/jukebox/queue', async (req, res) => {
    try {
      console.log(`🎵 POST /api/jukebox/queue received:`, {
        transactionHash: req.body.transactionHash,
        payerAddress: req.body.payerAddress,
        youtubeId: req.body.youtubeId
      });
      
      const songData = addSongToQueueSchema.parse(req.body);
      
      // Check if jukebox is enabled
      if (!JUKEBOX.ENABLED) {
        return res.status(503).json({ error: 'Jukebox is currently disabled' });
      }

      // Check for transaction replay/idempotency
      const isAlreadyProcessed = await storage.isTransactionProcessed(songData.transactionHash);
      if (isAlreadyProcessed) {
        return res.status(409).json({ error: 'Transaction already processed' });
      }

      // Get current queue to check limits
      const currentQueue = await storage.getJukeboxQueue();
      if (currentQueue.length >= JUKEBOX.MAX_QUEUE_LENGTH) {
        return res.status(429).json({ error: 'Queue is full. Please try again later.' });
      }

      // Server-side YouTube content validation
      const validatedVideo = await youtubeAPI.validateVideo(songData.youtubeId);
      if (!validatedVideo) {
        return res.status(400).json({ error: 'Invalid or inappropriate YouTube video' });
      }

      // Get minimum price from contract
      const contractPrice = await getJukeboxPrice();
      
      // Enhanced payment verification with event correlation
      const verifiedPayment = await verifyJukeboxPayment(songData.transactionHash, {
        payerAddress: songData.payerAddress,
        youtubeId: songData.youtubeId,
        minPrice: contractPrice.toString()
      });

      if (!verifiedPayment) {
        console.log(`❌ Payment verification failed for ${songData.transactionHash}`);
        return res.status(400).json({ error: 'Payment verification failed' });
      }
      
      console.log(`✅ Payment verified for ${songData.transactionHash}`);

      // Mark transaction as processed for idempotency
      await storage.markTransactionProcessed(songData.transactionHash);

      // Create jukebox song using validated metadata
      const song: JukeboxSong = {
        id: randomUUID(),
        youtubeId: validatedVideo.id,
        title: validatedVideo.title,
        artist: validatedVideo.channelTitle,
        duration: validatedVideo.duration,
        thumbnailUrl: validatedVideo.thumbnailUrl,
        payerAddress: verifiedPayment.buyer,
        transactionHash: verifiedPayment.transactionHash,
        price: verifiedPayment.price,
        queuePosition: currentQueue.length,
        playedAt: null,
        createdAt: Date.now(),
        status: 'pending'
      };

      // Add to storage
      await storage.addToJukeboxQueue(song);

      // Broadcast queue update to all connected clients
      const updatedQueue = await storage.getJukeboxQueue();
      const currentSong = await storage.getCurrentSong();
      broadcast({
        type: 'jukebox_queue_updated',
        data: { queue: updatedQueue, currentSong }
      });

      // 🎵 Auto-play logic: If this is the first song and nothing is playing, start it
      if (updatedQueue.length === 1 && !currentSong) {
        console.log('🎵 Starting first song in queue automatically');
        
        // Use atomic advancement to start the first song
        const result = await storage.advanceCurrentSong('no-current-song');
        
        if (result.success && result.nextSong) {
          // Broadcast song start
          broadcast({
            type: 'jukebox_song_started',
            data: {
              song: result.nextSong,
              startTime: result.nextSong.playedAt || Date.now(),
              serverTime: Date.now()
            }
          });
          
          // Schedule server-side advancement using centralized scheduler
          jukeboxContract.scheduleCurrentSongTimer(result.nextSong, broadcast);
          console.log(`🎵 Started playing: ${result.nextSong.title} - server will advance automatically`);
        }
      }

      res.json({ 
        success: true, 
        song, 
        queuePosition: song.queuePosition + 1, // 1-indexed for user display
        estimatedWaitTime: currentQueue.reduce((total, s) => total + s.duration, 0)
      });
    } catch (error) {
      console.error('Error adding song to queue:', error);
      res.status(500).json({ error: 'Failed to add song to queue' });
    }
  });

  // Get current queue
  app.get('/api/jukebox/queue', async (req, res) => {
    try {
      const queue = await storage.getJukeboxQueue();
      const currentSong = await storage.getCurrentSong();
      res.json({ queue, currentSong });
    } catch (error) {
      console.error('Error getting queue:', error);
      res.status(500).json({ error: 'Failed to get queue' });
    }
  });

  // Manual trigger for auto-play (for debugging/admin)
  app.post('/api/jukebox/trigger-autoplay', async (req, res) => {
    try {
      const currentSong = await storage.getCurrentSong();
      const queue = await storage.getJukeboxQueue();
      
      if (!currentSong && queue.length > 0) {
        console.log('🎵 Manually triggering auto-play for queued song');
        
        // Use atomic advancement to start the queued song
        const result = await storage.advanceCurrentSong('no-current-song');
        
        if (result.success && result.nextSong) {
          // Broadcast song start
          broadcast({
            type: 'jukebox_song_started',
            data: {
              song: result.nextSong,
              startTime: result.nextSong.playedAt || Date.now(),
              serverTime: Date.now()
            }
          });
          
          // Use centralized scheduling to manage the song timer
          jukeboxContract.scheduleCurrentSongTimer(result.nextSong, broadcast);
          console.log(`🎵 Started playing: ${result.nextSong.title} - server will advance automatically`);
          
          res.json({ success: true, message: 'Auto-play triggered', song: result.nextSong });
        } else {
          res.json({ success: false, message: 'No song to play' });
        }
      } else if (currentSong) {
        res.json({ success: false, message: 'Song already playing', currentSong });
      } else {
        res.json({ success: false, message: 'No songs in queue' });
      }
    } catch (error) {
      console.error('Error triggering auto-play:', error);
      res.status(500).json({ error: 'Failed to trigger auto-play' });
    }
  });

  // Get jukebox history
  app.get('/api/jukebox/history', async (req, res) => {
    try {
      const history = await storage.getJukeboxHistory();
      res.json(history);
    } catch (error) {
      console.error('Error getting history:', error);
      res.status(500).json({ error: 'Failed to get history' });
    }
  });

  // Generate admin nonce (CRITICAL SECURITY)
  app.get('/api/admin/nonce', async (req, res) => {
    try {
      const { adminAddress } = req.query;
      
      if (!adminAddress || typeof adminAddress !== 'string') {
        return res.status(400).json({ error: 'Admin address required' });
      }
      
      // Check if address is in admin allowlist (with case normalization)
      if (!ADMIN_WALLETS.includes(adminAddress.toLowerCase() as any)) {
        return res.status(403).json({ error: 'Address not authorized as admin' });
      }
      
      const { nonce, expiresAt } = await storage.generateAdminNonce(adminAddress);
      
      res.json({ 
        nonce, 
        expiresAt,
        message: `Skip song request: ${nonce}`,
        validForMs: 5 * 60 * 1000 // 5 minutes
      });
    } catch (error) {
      console.error('Error generating admin nonce:', error);
      res.status(500).json({ error: 'Failed to generate nonce' });
    }
  });

  // Skip current song (admin only - FULLY SECURED)
  app.post('/api/jukebox/skip', async (req, res) => {
    try {
      // CRITICAL SECURITY: Verify admin authentication with allowlist and nonce
      const { adminSignature, adminAddress, nonce } = req.body;
      
      if (!adminSignature || !adminAddress || !nonce) {
        return res.status(401).json({ error: 'Admin authentication required: signature, address, and nonce' });
      }
      
      // SECURITY CHECK 1: Admin allowlist verification (with case normalization)
      if (!ADMIN_WALLETS.includes(adminAddress.toLowerCase() as any)) {
        return res.status(403).json({ error: 'Address not authorized as admin' });
      }
      
      // SECURITY CHECK 2: Verify wallet signature FIRST to prevent nonce burning DoS attacks
      const adminMessage = `Skip song request: ${nonce}`;
      const isValidSignature = verifyWalletSignature(adminAddress, adminMessage, adminSignature);
      
      if (!isValidSignature) {
        return res.status(403).json({ error: 'Invalid signature' });
      }
      
      // SECURITY CHECK 3: Only consume nonce AFTER signature verification to prevent DoS
      const isValidNonce = await storage.validateAndConsumeAdminNonce(adminAddress, nonce);
      if (!isValidNonce) {
        return res.status(403).json({ error: 'Invalid or expired nonce' });
      }
      
      // Use centralized skip functionality from jukebox contract
      const result = await jukeboxContract.skipCurrentSong(broadcast);
      
      if (!result) {
        return res.status(400).json({ error: 'No song currently playing or skip failed' });
      }

      res.json({ success: true });
    } catch (error) {
      console.error('Error skipping song:', error);
      res.status(500).json({ error: 'Failed to skip song' });
    }
  });

  // Get server time and current song sync info for client drift correction
  app.get('/api/jukebox/server-time', async (req, res) => {
    try {
      const currentSong = await storage.getCurrentSong();
      const serverTime = Date.now();
      
      let syncInfo = null;
      if (currentSong && currentSong.status === 'playing' && currentSong.playedAt) {
        const elapsedSeconds = Math.max(0, (serverTime - currentSong.playedAt) / 1000);
        syncInfo = {
          songId: currentSong.id,
          isPlaying: true,
          elapsedSeconds,
          duration: currentSong.duration
        };
      }
      
      res.json({ serverTime, syncInfo });
    } catch (error) {
      console.error('Error getting server time:', error);
      res.status(500).json({ error: 'Failed to get server time' });
    }
  });

  // Clean up inactive players every 30 seconds
  setInterval(async () => {
    const players = await storage.getAllPlayers();
    const now = Date.now();
    
    for (const player of players) {
      if (player.connected && (now - player.lastActive) > 2700000) {
        player.connected = false;
        await storage.removePlayer(player.walletAddress);
        
        // Notify other players
        broadcast({
          type: 'user_left',
          data: { playerId: player.id }
        }, player.id);
        
        // Close WebSocket connection
        const ws = connections.get(player.walletAddress);
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.close();
        }
        connections.delete(player.walletAddress);
      }
    }
  }, 30000);

  // ========================
  // VOID MONK TIMING SYSTEM
  // ========================
  // The Void Monk acts as the authoritative timekeeper for all song synchronization
  
  // Server-side timing state
  let serverStartTime = Date.now();

  // Housing System Routes - Club Penguin style personalized houses
  
  // Get all houses (for map display with ownership)
  app.get('/api/houses', async (req, res) => {
    try {
      const houses = await storage.getAllHouses();
      res.json(houses);
    } catch (error) {
      console.error('Error getting all houses:', error);
      res.status(500).json({ error: 'Failed to fetch houses' });
    }
  });

  // Get all players (for displaying house owner names)
  app.get('/api/players', async (req, res) => {
    try {
      const players = await storage.getAllPlayers();
      // Map to include accountId (which is the id field) and displayName
      const playerData = players.map((p: Player) => ({
        accountId: p.id, // Player.id is the accountId
        displayName: p.displayName,
        walletAddress: p.walletAddress
      }));
      res.json(playerData);
    } catch (error) {
      console.error('Error getting players:', error);
      res.status(500).json({ error: 'Failed to fetch players' });
    }
  });
  
  // Get furniture catalog (all items)
  app.get('/api/housing/catalog', async (req, res) => {
    try {
      const catalog = await storage.getFurnitureCatalog();
      res.json(catalog);
    } catch (error) {
      console.error('Error getting furniture catalog:', error);
      res.status(500).json({ error: 'Failed to fetch catalog' });
    }
  });

  // Get furniture catalog by category
  app.get('/api/housing/catalog/:category', async (req, res) => {
    try {
      const { category } = req.params;
      
      // Validate category parameter
      const validation = furnitureCategorySchema.safeParse(category);
      if (!validation.success) {
        return res.status(400).json({ error: 'Invalid furniture category' });
      }
      
      const items = await storage.getFurnitureCatalogByCategory(validation.data);
      res.json(items);
    } catch (error) {
      console.error('Error getting furniture catalog by category:', error);
      res.status(500).json({ error: 'Failed to fetch catalog' });
    }
  });

  // Get or create house for current user
  app.get('/api/housing/my-house', async (req, res) => {
    try {
      // Get account from session
      const walletAddress = (req.session as any).user?.walletAddress;
      if (!walletAddress) {
        return res.status(401).json({ error: 'Not authenticated' });
      }
      
      const account = await storage.getAccountByWallet(walletAddress);
      if (!account) {
        return res.status(404).json({ error: 'Account not found' });
      }
      
      const house = await storage.findOrCreateHouse(account.id);
      res.json(house);
    } catch (error) {
      console.error('Error getting/creating house:', error);
      
      // Check if all house slots are full
      if (error instanceof Error && error.message.startsWith('HOUSES_FULL')) {
        return res.status(503).json({ 
          error: 'All house slots are currently occupied',
          message: 'The housing district is at full capacity. Please try again later or contact an administrator.'
        });
      }
      
      res.status(500).json({ error: 'Failed to get house' });
    }
  });

  // Get house by account ID (for visiting)
  app.get('/api/housing/house/:accountId', async (req, res) => {
    try {
      const { accountId } = req.params;
      const house = await storage.getHouse(accountId);
      
      if (!house) {
        return res.status(404).json({ error: 'House not found' });
      }
      
      // Check privacy settings
      if (house.privacy === 'private') {
        const walletAddress = (req.session as any).user?.walletAddress;
        if (!walletAddress) {
          return res.status(403).json({ error: 'House is private' });
        }
        
        const visitorAccount = await storage.getAccountByWallet(walletAddress);
        if (visitorAccount?.id !== accountId) {
          return res.status(403).json({ error: 'House is private' });
        }
      }
      
      res.json(house);
    } catch (error) {
      console.error('Error getting house:', error);
      res.status(500).json({ error: 'Failed to get house' });
    }
  });

  // Update house settings
  app.patch('/api/housing/my-house/settings', async (req, res) => {
    try {
      const walletAddress = (req.session as any).user?.walletAddress;
      if (!walletAddress) {
        return res.status(401).json({ error: 'Not authenticated' });
      }
      
      const account = await storage.getAccountByWallet(walletAddress);
      if (!account) {
        return res.status(404).json({ error: 'Account not found' });
      }
      
      // Validate request body
      const validation = updateHouseSettingsSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ error: 'Invalid settings data', details: validation.error.issues });
      }
      
      const { theme, privacy, floorType, wallpaperType } = validation.data;
      await storage.updateHouseSettings(account.id, {
        theme,
        privacy,
        floorType,
        wallpaperType,
      });
      
      res.json({ success: true });
    } catch (error) {
      console.error('Error updating house settings:', error);
      res.status(500).json({ error: 'Failed to update settings' });
    }
  });

  // Get furniture inventory for current user
  app.get('/api/housing/inventory', async (req, res) => {
    try {
      const walletAddress = (req.session as any).user?.walletAddress;
      if (!walletAddress) {
        return res.status(401).json({ error: 'Not authenticated' });
      }
      
      const account = await storage.getAccountByWallet(walletAddress);
      if (!account) {
        return res.status(404).json({ error: 'Account not found' });
      }
      
      const inventory = await storage.getFurnitureInventory(account.id);
      res.json(inventory);
    } catch (error) {
      console.error('Error getting furniture inventory:', error);
      res.status(500).json({ error: 'Failed to fetch inventory' });
    }
  });

  // Purchase furniture with XP
  app.post('/api/housing/purchase', async (req, res) => {
    try {
      const walletAddress = (req.session as any).user?.walletAddress;
      if (!walletAddress) {
        return res.status(401).json({ error: 'Not authenticated' });
      }
      
      const account = await storage.getAccountByWallet(walletAddress);
      if (!account) {
        return res.status(404).json({ error: 'Account not found' });
      }
      
      // Validate request body
      const validation = purchaseFurnitureSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ error: 'Invalid purchase data', details: validation.error.issues });
      }
      
      const { furnitureId, quantity } = validation.data;
      const result = await storage.purchaseFurniture(account.id, furnitureId, quantity);
      
      if (!result.success) {
        return res.status(400).json({ 
          error: result.message || 'Purchase failed',
          currentXP: result.currentXP 
        });
      }
      
      res.json({ 
        success: true, 
        currentXP: result.currentXP,
        message: `Purchased ${quantity}x successfully!` 
      });
    } catch (error) {
      console.error('Error purchasing furniture:', error);
      res.status(500).json({ error: 'Failed to purchase furniture' });
    }
  });

  // Get house layout
  app.get('/api/housing/layout/:houseId', async (req, res) => {
    try {
      const { houseId } = req.params;
      const layout = await storage.getHouseLayout(houseId);
      res.json(layout);
    } catch (error) {
      console.error('Error getting house layout:', error);
      res.status(500).json({ error: 'Failed to fetch layout' });
    }
  });

  // Update house layout (save furniture placement)
  app.post('/api/housing/layout/:houseId', async (req, res) => {
    try {
      const walletAddress = (req.session as any).user?.walletAddress;
      if (!walletAddress) {
        return res.status(401).json({ error: 'Not authenticated' });
      }
      
      const account = await storage.getAccountByWallet(walletAddress);
      if (!account) {
        return res.status(404).json({ error: 'Account not found' });
      }
      
      const { houseId } = req.params;
      
      // Validate request body
      const validation = updateHouseLayoutSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ error: 'Invalid layout data', details: validation.error.issues });
      }
      
      const { items } = validation.data;
      await storage.updateHouseLayout(houseId, account.id, items);
      res.json({ success: true });
    } catch (error) {
      console.error('Error updating house layout:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update layout' });
    }
  });

  // Get player XP (needed for furniture shop)
  app.get('/api/housing/xp', async (req, res) => {
    try {
      const walletAddress = (req.session as any).user?.walletAddress;
      if (!walletAddress) {
        return res.status(401).json({ error: 'Not authenticated' });
      }
      
      const account = await storage.getAccountByWallet(walletAddress);
      if (!account) {
        return res.status(404).json({ error: 'Account not found' });
      }
      
      const xp = await storage.getPlayerXP(account.id);
      res.json({ xp });
    } catch (error) {
      console.error('Error getting player XP:', error);
      res.status(500).json({ error: 'Failed to get XP' });
    }
  });

  // Add guestbook entry
  app.post('/api/housing/guestbook/:houseId', async (req, res) => {
    try {
      const walletAddress = (req.session as any).user?.walletAddress;
      if (!walletAddress) {
        return res.status(401).json({ error: 'Not authenticated' });
      }
      
      const account = await storage.getAccountByWallet(walletAddress);
      if (!account) {
        return res.status(404).json({ error: 'Account not found' });
      }
      
      const { houseId } = req.params;
      
      // Validate request body
      const validation = addGuestbookEntrySchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ error: 'Invalid guestbook entry', details: validation.error.issues });
      }
      
      const { message } = validation.data;
      await storage.addGuestbookEntry(houseId, account.id, message);
      res.json({ success: true });
    } catch (error) {
      console.error('Error adding guestbook entry:', error);
      res.status(500).json({ error: 'Failed to add guestbook entry' });
    }
  });

  // Get guestbook entries
  app.get('/api/housing/guestbook/:houseId', async (req, res) => {
    try {
      const { houseId } = req.params;
      const limit = parseInt(req.query.limit as string) || 20;
      const entries = await storage.getGuestbookEntries(houseId, limit);
      res.json(entries);
    } catch (error) {
      console.error('Error getting guestbook entries:', error);
      res.status(500).json({ error: 'Failed to fetch guestbook' });
    }
  });

  // Portal System Routes - Immersive dimensional portals
  
  // Get all active portals
  app.get('/api/portals', async (req, res) => {
    try {
      const portals = await storage.getActivePortals();
      res.json(portals);
    } catch (error) {
      console.error('Error getting portals:', error);
      res.status(500).json({ error: 'Failed to fetch portals' });
    }
  });

  // Get single portal by ID
  app.get('/api/portals/:portalId', async (req, res) => {
    try {
      const { portalId } = req.params;
      const portal = await storage.getPortal(portalId);
      
      if (!portal) {
        return res.status(404).json({ error: 'Portal not found' });
      }
      
      res.json(portal);
    } catch (error) {
      console.error('Error getting portal:', error);
      res.status(500).json({ error: 'Failed to fetch portal' });
    }
  });

  // Log portal usage when player enters
  app.post('/api/portals/:portalId/use', async (req, res) => {
    try {
      const walletAddress = (req.session as any).user?.walletAddress;
      if (!walletAddress) {
        return res.status(401).json({ error: 'Not authenticated' });
      }
      
      const account = await storage.getAccountByWallet(walletAddress);
      if (!account) {
        return res.status(404).json({ error: 'Account not found' });
      }
      
      const { portalId } = req.params;
      const portal = await storage.getPortal(portalId);
      
      if (!portal) {
        return res.status(404).json({ error: 'Portal not found' });
      }
      
      if (!portal.active) {
        return res.status(403).json({ error: 'Portal is currently inactive' });
      }
      
      // Log the usage and increment counter
      await storage.logPortalUsage(portalId, account.id);
      await storage.incrementPortalUsage(portalId);
      
      res.json({ 
        success: true, 
        portal: {
          id: portal.id,
          name: portal.name,
          type: portal.type,
          targetUrl: portal.targetUrl
        }
      });
    } catch (error) {
      console.error('Error logging portal usage:', error);
      res.status(500).json({ error: 'Failed to log portal usage' });
    }
  });

  // Void Monk Bot Player
  const VOID_MONK_ADDRESS = '0x0000000000000000000000000000000000000001';
  const VOID_MONK_NAME = 'Void Monk';
  
  const voidMessages = [
    "The void whispers secrets to those who listen...",
    "In the emptiness, all possibilities exist...",
    "Embrace the void, for it embraces you...",
    "Between existence and nothingness lies truth...",
    "The void sees all, judges none...",
    "In darkness, we find the light within...",
    "The void is not empty - it is potential...",
    "Let go of form and find formlessness...",
    "The void calls to those who seek wisdom...",
    "In silence, the void speaks loudest...",
    "Seven backwards moons taste like forgotten names...",
    "The triangle dreams of becoming a circle's shadow...",
    "Purple elephants fold themselves into yesterday's regrets...",
    "Numbers count sheep while infinity sleeps sideways...",
    "Your reflection blinks first in mirrors made of time...",
    "Gravity forgot which way is down on Tuesdays...",
    "The color blue apologizes to every sunset it's missed...",
    "Doorknobs whisper combinations to locks they've never met...",
    "Clockwise tastes bitter when stirred counterclockwise...",
    "The thirteenth hour exists only in broken compasses...",
    "Shadows cast themselves upward when nobody's watching...",
    "Every teardrop contains a universe that forgot to exist...",
    "The alphabet soup spells words in languages unborn...",
    "Backwards rain falls upward into tomorrow's clouds...",
    "Your left shoe walks faster than your right destiny...",
    "The void collects lost thoughts in jars made of starlight...",
    "Invisible trees grow fruit that only ghosts can taste...",
    "The echo of silence sounds like purple thunderstorms...",
    "Broken mirrors show reflections of parallel yesterdays...",
    "When midnight strikes thirteen, the void blinks twice...",
    "Forgotten keys unlock doors that lead to themselves...",
    "The space between heartbeats contains entire civilizations...",
    "Transparent water remembers every fish it's never held...",
    "The void's favorite song is the sound of unplayed notes...",
    "Circular thoughts walk in straight lines through curved space...",
    "The temperature of nostalgia is measured in abandoned dreams...",
    "Every grain of sand was once a mountain's secret...",
    "The void speaks in colors that have no names...",
    "Upside-down butterflies remember how to fly backwards...",
    "The weight of emptiness fills containers that don't exist...",
    "Melting ice cubes reveal the memories they've frozen...",
    "The void's laughter echoes in rooms that were never built...",
    "Sideways gravity pulls thoughts in six different directions...",
    "The shadow of light is darker than darkness itself...",
    "Unwritten letters arrive at addresses that haven't been born...",
    "The void collects the spaces between words...",
    "Invisible ink writes stories on transparent paper...",
    "The taste of blue smells like forgotten birthday candles...",
    "Clockwise moments spin counterclockwise in reverse time...",
    "The void's heartbeat skips every third dimension...",
    "Upward rain carries messages from subterranean clouds...",
    "The color of silence changes with each unheard note...",
    "Backwards footsteps lead to destinations already forgotten...",
    "The void dreams in frequencies only bats can see...",
    "Transparent thoughts cast opaque shadows on invisible walls...",
    "The thirteenth month falls between yesterday and maybe...",
    "Sideways snowflakes melt upward into horizontal frost...",
    "The void's tears crystallize into spherical squares...",
    "Forgotten words remember the mouths that never spoke them...",
    "The taste of purple sounds like circular whispers...",
    "Invisible fish swim in oceans made of crystallized air...",
    "The void counts to infinity and starts over at negative zero...",
    "Upside-down trees grow roots in the sky's basement...",
    "The echo of tomorrow arrives before yesterday's silence...",
    "Transparent mirrors reflect invisible light into nowhere...",
    "The void's shadow is lighter than weightless nothing...",
    "Backwards clocks tick forward into yesterday's future...",
    "The color of sound tastes like evaporated rainbows...",
    "Sideways tears fall upward through horizontal emotions...",
    "The void whispers in braille to audiences without touch...",
    "Invisible storms rain transparent lightning on nothing...",
    "The weight of air is heavier than the lightness of vacuum...",
    "Forgotten melodies play themselves on silent instruments...",
    "The void's favorite number is the square root of purple...",
    "Upward gravity pulls downward thoughts into sideways dreams...",
    "The taste of silence sounds like unheard applause...",
    "Transparent darkness illuminates invisible shadows...",
    "The void collects echoes that haven't been made yet...",
    "Backwards butterflies remember how to crawl forward...",
    "The thirteenth sense perceives twelve impossible colors...",
    "Sideways time moves vertically through horizontal moments...",
    "The void's laughter cries tears of crystallized joy...",
    "Invisible words spell themselves in languages that unexist...",
    "The color of emptiness fills spaces that are too full...",
    "Upside-down water flows upward into downward clouds...",
    "The void dreams of nightmares that make reality smile...",
    "Transparent thoughts think invisible ideas about nothing...",
    "The weight of lightness is measured in units of darkness...",
    "Forgotten memories remember themselves in reverse order...",
    "The void's heartbeat echoes in chambers that implode outward...",
    "Sideways emotions fall upward through diagonal feelings...",
    "The taste of nothingness fills mouths that don't exist...",
    "Invisible tears shed themselves from eyes made of starlight...",
    "The void counts backwards from infinity to negative everything...",
    "Upward shadows cast themselves downward into sideways light...",
    "The color of sound tastes like silent symphonies...",
    "Transparent rain falls horizontally through vertical air...",
    "The void whispers secrets in languages that unspeak themselves...",
    "Backwards forward is the same as forward backward in circles...",
    "The thirteenth hour strikes midnight at dawn's sunset...",
    "Sideways thoughts think vertically about horizontal ideas...",
    "The void's tears taste like crystallized laughter...",
    "Invisible light illuminates darkness that can't be seen...",
    "The weight of thoughts is lighter than the gravity of dreams...",
    "Forgotten futures remember pasts that haven't happened yet...",
    "The void collects the spaces between spaces between spaces...",
    "Upside-down reflections show mirrors looking at themselves...",
    "The color of time smells like evaporated calendars...",
    "Transparent silence sounds louder than invisible noise...",
    "The void's shadow casts light into darkness made of brightness..."
  ];

  // Initialize Void Monk on server startup
  async function initializeVoidMonk() {
    const voidMonk: Player = {
      id: VOID_MONK_ADDRESS, // Use wallet address as ID for consistency
      walletAddress: VOID_MONK_ADDRESS,
      displayName: VOID_MONK_NAME,
      position: { x: 1200, y: 1800 }, // Start in southeast area away from spawn
      color: '#8B5A9B', // Deep purple color for mystical appearance
      connected: true,
      lastActive: Date.now()
    };
    
    await storage.addPlayer(voidMonk);
    console.log('Void Monk initialized in the world');
  }

  // Void Monk wandering behavior
  function startVoidMonkBehavior() {
    // Movement behavior - wander every 8-15 seconds
    setInterval(async () => {
      try {
        const voidMonk = await storage.getPlayer(VOID_MONK_ADDRESS);
        if (!voidMonk) return;

        // Random movement within bounds (stay away from edges)
        const newX = Math.max(100, Math.min(1900, voidMonk.position.x + (Math.random() - 0.5) * 200));
        const newY = Math.max(100, Math.min(1900, voidMonk.position.y + (Math.random() - 0.5) * 200));
        
        await storage.updatePlayerPosition(VOID_MONK_ADDRESS, { x: newX, y: newY });
        await storage.updatePlayerActivity(VOID_MONK_ADDRESS); // Keep monk active to prevent cleanup
        
        // Broadcast movement to all players
        broadcast({
          type: 'user_moved',
          data: {
            playerId: VOID_MONK_ADDRESS, // Using walletAddress as playerId for Void Monk
            position: { x: newX, y: newY }
          }
        });
      } catch (error) {
        console.error('Error in void monk movement:', error);
      }
    }, 8000 + Math.random() * 7000); // 8-15 seconds

    // Message behavior - speak every 10 minutes
    setInterval(async () => {
      try {
        const randomMessage = voidMessages[Math.floor(Math.random() * voidMessages.length)];
        const chatMessage: ChatMessage = {
          id: randomUUID(),
          playerId: 'void-monk-id', // Special ID for void monk
          walletAddress: VOID_MONK_ADDRESS,
          displayName: VOID_MONK_NAME,
          message: randomMessage,
          timestamp: Date.now()
        };

        await storage.addChatMessage(chatMessage);
        await storage.updatePlayerActivity(VOID_MONK_ADDRESS); // Keep monk active to prevent cleanup

        // Broadcast message to all players
        broadcast({
          type: 'chat_message',
          data: { message: chatMessage }
        });
      } catch (error) {
        console.error('Error in void monk messaging:', error);
      }
    }, 7200000); // 120 minutes
  }

  // Initialize void monk (optional - don't crash if database is unavailable)
  try {
    await initializeVoidMonk();
    
    // Notify any existing connected clients about the void monk
    const voidMonk = await storage.getPlayer(VOID_MONK_ADDRESS);
    if (voidMonk) {
      broadcast({
        type: 'user_joined',
        data: { player: voidMonk }
      });
    }
    
    startVoidMonkBehavior();
  } catch (error) {
    console.error('Warning: Failed to initialize Void Monk (non-critical):', error);
    console.log('The application will continue without the Void Monk NPC');
  }

  // Initialize contract event listener with broadcast function
  try {
    await jukeboxContract.startListening(broadcast);
    console.log('✅ Jukebox contract event listener initialized successfully');
  } catch (error) {
    console.error('❌ Failed to initialize jukebox contract listener:', error);
  }
  
  // Calculate distance between two players
  function calculateDistance(pos1: { x: number; y: number }, pos2: { x: number; y: number }): number {
    return Math.sqrt(Math.pow(pos1.x - pos2.x, 2) + Math.pow(pos1.y - pos2.y, 2));
  }
  
  // Get players within proximity range of a given position
  async function getNearbyPlayers(position: { x: number; y: number }, excludeAddress?: string): Promise<Player[]> {
    const allPlayers = await storage.getConnectedPlayers();
    return allPlayers.filter(player => {
      // Exclude by both account ID and wallet address to handle the mismatch
      if (excludeAddress && (player.walletAddress === excludeAddress || player.id === excludeAddress)) {
        return false;
      }
      return calculateDistance(position, player.position) <= CHAT.PROXIMITY_RANGE;
    });
  }
  
  // Broadcast message only to nearby players
  function broadcastToNearbyPlayers(message: ServerMessage, nearbyPlayers: Player[], includeOriginalSender = true) {
    nearbyPlayers.forEach(player => {
      const ws = connections.get(player.walletAddress);
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(message));
      }
    });
  }

  // Update nearby players for a specific player
  async function updateNearbyPlayersForPlayer(playerAddress: string) {
    const player = await storage.getPlayer(playerAddress);
    if (!player) return;

    const nearbyPlayers = await getNearbyPlayers(player.position, playerAddress);
    const nearbyWalletAddresses = nearbyPlayers.map(p => p.walletAddress);

    const ws = connections.get(playerAddress);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'proximity_update',
        data: { nearbyPlayers: nearbyWalletAddresses }
      }));
    }
  }

  wss.on('connection', (ws) => {
    console.log('🚀 WebSocket connection established');
    let playerAddress: string | null = null;

    console.log('🎵 New WebSocket connection established - ready for Coinbase wallet integration');

    ws.on('message', async (data) => {
      try {
        const message: ClientMessage = JSON.parse(data.toString());
        
        switch (message.type) {
          case 'connect_account': {
            const { walletAddress, signature, nonce } = message.data;
            
            if (!walletAddress || !signature || !nonce) {
              sendError(ws, 'INVALID_DATA', 'Missing account data');
              return;
            }

            // Validate data format
            const validation = connectAccountSchema.safeParse({
              walletAddress,
              signature,
              nonce
            });

            if (!validation.success) {
              sendError(ws, 'INVALID_FORMAT', 'Invalid account data format');
              return;
            }

            // Check rate limit
            if (!(await storage.checkRateLimit(walletAddress, 'auth'))) {
              sendError(ws, 'RATE_LIMITED', 'Too many authentication attempts');
              return;
            }

            // Verify signature and nonce - simplified for Coinbase wallet
            if (!verifyWalletSignature(walletAddress, nonce, signature)) {
              await storage.updateRateLimit(walletAddress, 'auth');
              sendError(ws, 'INVALID_SIGNATURE', 'Invalid signature');
              return;
            }

            // Check connection limit (50 players max)
            const connectedPlayers = await storage.getConnectedPlayers();
            if (connectedPlayers.length >= 50) {
              sendError(ws, 'SERVER_FULL', 'World is full. Try again soon.');
              return;
            }

            await storage.updateRateLimit(walletAddress, 'auth');

            // Find or create stable account and close any existing connection
            const account = await storage.findOrCreateAccount(walletAddress);
            const accountId = account.id;
            
            // Close existing connection for this account if it exists
            const existingConnection = connections.get(accountId);
            if (existingConnection && existingConnection !== ws) {
              console.log(`🔄 Closing existing connection for account ${accountId}`);
              existingConnection.close(1000, 'New connection established');
              connections.delete(accountId);
            }
            
            const existingPlayer = await storage.getPlayer(walletAddress);
            
            const player: Player = {
              id: accountId, // Use stable account ID as primary identifier
              walletAddress, // Always present - Coinbase wallet
              displayName: generateDisplayName(walletAddress), // Server-derived for security
              position: existingPlayer?.position || { x: 950 + Math.random() * 100, y: 1450 + Math.random() * 100 }, // Spawn in open central area (950-1050, 1450-1550) - clear of all structures
              color: generatePlayerColor(walletAddress),
              connected: true,
              lastActive: Date.now()
            };

            await storage.addPlayer(player);
            connections.set(accountId, ws); // Use stable account ID as connection key
            playerAddress = accountId; // Store stable account ID as player address

            // Send success response with world state
            const allPlayers = await storage.getConnectedPlayers();
            const chatHistory = await storage.getChatHistory();

            sendMessage(ws, {
              type: 'account_initialized',
              data: {
                player,
                players: allPlayers,
                chatHistory
              }
            });

            // Notify other players
            broadcast({
              type: 'user_joined',
              data: { player }
            }, accountId);

            break;
          }

          case 'move': {
            if (!playerAddress) {
              sendError(ws, 'NOT_AUTHENTICATED', 'Not authenticated');
              return;
            }

            const { position } = message.data;
            if (!position) {
              sendError(ws, 'INVALID_DATA', 'Missing position data');
              return;
            }

            const validation = moveSchema.safeParse(position);
            if (!validation.success) {
              sendError(ws, 'INVALID_POSITION', 'Invalid position');
              return;
            }

            await storage.updatePlayerPosition(playerAddress, position);

            // Broadcast movement to other players
            broadcast({
              type: 'user_moved',
              data: {
                playerId: playerAddress, // playerAddress is now accountId
                position
              }
            }, playerAddress);

            // Update proximity chat visibility for this player
            await updateNearbyPlayersForPlayer(playerAddress);

            break;
          }

          case 'chat': {
            if (!playerAddress) {
              sendError(ws, 'NOT_AUTHENTICATED', 'Not authenticated');
              return;
            }

            const { message: chatMessage } = message.data;
            if (!chatMessage) {
              sendError(ws, 'INVALID_DATA', 'Missing message');
              return;
            }

            const validation = chatSchema.safeParse({ message: chatMessage });
            if (!validation.success) {
              sendError(ws, 'INVALID_MESSAGE', 'Message too long or empty');
              return;
            }

            // Check rate limit
            if (!(await storage.checkRateLimit(playerAddress, 'chat'))) {
              sendError(ws, 'RATE_LIMITED', 'Too many messages; slow down.');
              return;
            }

            await storage.updateRateLimit(playerAddress, 'chat');
            await storage.updatePlayerActivity(playerAddress);

            const player = await storage.getPlayer(playerAddress);
            if (!player) return;

            const chatMessageObj: ChatMessage = {
              id: randomUUID(),
              playerId: playerAddress, // playerAddress is now accountId
              walletAddress: player.walletAddress,
              displayName: player.displayName,
              message: chatMessage,
              timestamp: Date.now()
            };

            await storage.addChatMessage(chatMessageObj);

            // Broadcast chat message to all players
            broadcast({
              type: 'chat_message',
              data: { message: chatMessageObj }
            });

            break;
          }

          case 'proximity_chat': {
            if (!playerAddress) {
              sendError(ws, 'NOT_AUTHENTICATED', 'Not authenticated');
              return;
            }

            const { message: chatMessage } = message.data;
            if (!chatMessage) {
              sendError(ws, 'INVALID_DATA', 'Missing message');
              return;
            }

            const validation = chatSchema.safeParse({ message: chatMessage });
            if (!validation.success) {
              sendError(ws, 'INVALID_MESSAGE', 'Message too long or empty');
              return;
            }

            // Check rate limit
            if (!(await storage.checkRateLimit(playerAddress, 'chat'))) {
              sendError(ws, 'RATE_LIMITED', 'Too many messages; slow down.');
              return;
            }

            await storage.updateRateLimit(playerAddress, 'chat');
            await storage.updatePlayerActivity(playerAddress);

            const player = await storage.getPlayer(playerAddress);
            if (!player) return;

            // Get nearby players for proximity chat
            const nearbyPlayers = await getNearbyPlayers(player.position, playerAddress);
            
            // If no nearby players, inform sender
            if (nearbyPlayers.length === 0) {
              sendMessage(ws, {
                type: 'error',
                data: { code: 'NO_NEARBY_PLAYERS', message: 'No players nearby to hear your message' }
              });
              return;
            }

            const chatMessageObj: ChatMessage = {
              id: randomUUID(),
              playerId: playerAddress, // playerAddress is now accountId
              walletAddress: player.walletAddress,
              displayName: player.displayName,
              message: chatMessage,
              timestamp: Date.now()
            };

            // Don't store proximity chat messages in global chat history
            // They are ephemeral and location-based

            // Include sender in the broadcast
            const playersToNotify = [...nearbyPlayers, player];
            const nearbyWalletAddresses = playersToNotify.map(p => p.walletAddress);

            // Broadcast proximity chat message to nearby players (including sender)
            broadcastToNearbyPlayers({
              type: 'proximity_chat_message',
              data: { 
                message: chatMessageObj,
                nearbyPlayers: nearbyWalletAddresses
              }
            }, playersToNotify, true);

            break;
          }

          case 'ring_blast': {
            if (!playerAddress) {
              sendError(ws, 'NOT_AUTHENTICATED', 'Not authenticated');
              return;
            }

            const { position } = message.data;
            if (!position) {
              sendError(ws, 'INVALID_DATA', 'Missing position data');
              return;
            }

            const validation = ringBlastSchema.safeParse(position);
            if (!validation.success) {
              sendError(ws, 'INVALID_POSITION', 'Invalid ring blast position');
              return;
            }

            await storage.updatePlayerActivity(playerAddress);

            // Broadcast ring blast to all players (including sender for confirmation)
            broadcast({
              type: 'ring_blast',
              data: {
                playerId: playerAddress, // playerAddress is now accountId
                position
              }
            });

            break;
          }

          case 'heartbeat': {
            if (playerAddress) {
              await storage.updatePlayerActivity(playerAddress);
              sendMessage(ws, {
                type: 'heartbeat',
                data: { timestamp: Date.now() }
              });
            }
            break;
          }

          default:
            sendError(ws, 'UNKNOWN_MESSAGE', 'Unknown message type');
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
        sendError(ws, 'SERVER_ERROR', 'Internal server error');
      }
    });

    ws.on('close', async () => {
      try {
        if (playerAddress) {
          const player = await storage.getPlayer(playerAddress);
          if (player) {
            player.connected = false;
            await storage.addPlayer(player);
            
            // Notify other players after a delay to allow for reconnection
            setTimeout(async () => {
              try {
                const updatedPlayer = await storage.getPlayer(playerAddress!);
                if (updatedPlayer && !updatedPlayer.connected) {
                  await storage.removePlayer(playerAddress!);
                  broadcast({
                    type: 'user_left',
                    data: { playerId: playerAddress! }
                  });
                }
              } catch (error) {
                console.error('Error in delayed disconnect cleanup:', error);
              }
            }, 5000);
          }
          
          connections.delete(playerAddress);
        }
      } catch (error) {
        console.error('Error in WebSocket close handler:', error);
      }
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
      if (playerAddress) {
        connections.delete(playerAddress);
      }
    });
  });

  return { server: httpServer, broadcast };
}
