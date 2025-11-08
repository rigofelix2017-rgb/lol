export interface Position {
  x: number;
  y: number;
}

export interface GamePlayer {
  id: string; // accountId (UUID) - unified identifier  
  walletAddress: string; // Always present (embedded or external wallet)
  walletType: 'embedded' | 'external' | 'smart'; // Type of wallet
  displayName: string;
  position: Position;
  color: string;
  connected: boolean;
}

export interface RingBlast {
  id: string;
  position: Position;
  startTime: number;
  duration: number; // in milliseconds
  maxRadius: number;
  color: string;
  walletAddress?: string; // Player who triggered the ring
  isCollaborative?: boolean; // Whether this is a mega-ring from collaboration
  collaboratorCount?: number; // Number of players involved in collaboration
}

export interface CollaborativeRing {
  id: string;
  centerPosition: Position;
  startTime: number;
  duration: number;
  maxRadius: number;
  collaborators: string[]; // Wallet addresses of collaborating players
  sourceRings: RingBlast[]; // Original ring blasts that formed this collaboration
}

export interface TipAnimation {
  id: string;
  position: Position;
  amount: string;
  startTime: number;
  duration: number;
  fromPlayer: string;
  toPlayer: string;
}

export interface GoldenAscendancy {
  id: string;
  position: Position;
  startTime: number;
  duration: number;
  monkWalletAddress: string;
}

export interface CrystalGlow {
  id: string;
  crystalId: string;
  startTime: number;
  duration: number;
  intensity: number;
}

export interface GameState {
  players: Map<string, GamePlayer>;
  currentPlayer: GamePlayer | null;
  chatMessages: Array<{
    id: string;
    walletAddress: string;
    displayName: string;
    message: string;
    timestamp: number;
  }>;
}

import { AudioPlayer } from './audio-player';
import { GameStateManager } from './game-state-manager';
import { EffectManager } from './effect-manager';
import { PlayerRenderer } from './player-renderer';
import { Object3DRenderer, Pseudo3DObject } from './object-3d-renderer';
import { PLAYER } from '@shared/constants';

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private camera: { x: number; y: number };
  private cameraWorld: { x: number; y: number } = { x: 0, y: 0 };
  private animationId: number | null = null;
  
  // Focused manager instances
  private audioPlayer: AudioPlayer;
  private gameStateManager: GameStateManager;
  private effectManager: EffectManager;
  private playerRenderer: PlayerRenderer;
  private object3DRenderer: Object3DRenderer;
  
  // 3D Objects in the world
  private world3DObjects: Pseudo3DObject[] = [];
  
  // World boundaries
  private readonly worldWidth = 2000;
  private readonly worldHeight = 2000;
  
  // Jukebox configuration
  // Jukebox is now a 3D object in world3DObjects array
  private jukeboxModalVisible = false;
  private jukeboxModalListener: ((visible: boolean) => void) | null = null;
  
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.camera = { x: 0, y: 0 };
    
    // Initialize focused managers
    this.audioPlayer = new AudioPlayer();
    this.gameStateManager = new GameStateManager();
    this.effectManager = new EffectManager();
    this.playerRenderer = new PlayerRenderer();
    this.object3DRenderer = new Object3DRenderer();
    
    // Initialize 3D objects in the world
    this.initialize3DObjects();
    
    // Set up monk ascension sound callback
    this.effectManager.setMonkAscensionCallback(() => {
      this.audioPlayer.playMonkAscension();
    });
    
    // Set up ring blast sound callback with collaboration support
    this.effectManager.setRingBlastCallback((collaboratorCount?: number) => {
      this.audioPlayer.playRingBlastWithCollaboration(collaboratorCount || 1);
    });
    
    // Phase 2: Set up tip sound callback
    this.effectManager.setTipSoundCallback((amount: number) => {
      this.audioPlayer.playTipSound(amount);
    });
    
    // Set up crystal resonance sound callback
    this.effectManager.setCrystalResonanceCallback(() => {
      this.audioPlayer.playCrystalResonance();
    });
    
    this.setupCanvas();
  }

  private initialize3DObjects() {
    // Create various 3D objects around the world
    this.world3DObjects = [
      // Central city buildings
      {
        id: 'central-tower',
        position: { x: 1000, y: 1000 },
        type: 'tower',
        width: 60,
        height: 150,
        depth: 60,
        color: '#4A5D23',
        name: 'Central Tower'
      },
      {
        id: 'town-hall',
        position: { x: 800, y: 800 },
        type: 'building',
        width: 120,
        height: 80,
        depth: 80,
        color: '#8B4513',
        name: 'Town Hall'
      },
      {
        id: 'crystal-formation',
        position: { x: 1200, y: 600 },
        type: 'crystal',
        width: 80,
        height: 100,
        depth: 80,
        color: '#00AAFF',
        name: 'Energy Crystal'
      },
      // Monuments and landmarks
      {
        id: 'void-monument',
        position: { x: 200, y: 200 },
        type: 'monument',
        width: 40,
        height: 120,
        depth: 40,
        color: '#2F4F4F',
        name: 'Void Monument'
      },
      {
        id: 'corner-building',
        position: { x: 1800, y: 1800 },
        type: 'building',
        width: 100,
        height: 70,
        depth: 60,
        color: '#654321',
        name: 'Corner Market'
      },
      // More crystals for visual appeal
      {
        id: 'small-crystal-1',
        position: { x: 300, y: 1200 },
        type: 'crystal',
        width: 40,
        height: 60,
        depth: 40,
        color: '#FF6B6B'
      },
      {
        id: 'small-crystal-2',
        position: { x: 1500, y: 1200 },
        type: 'crystal',
        width: 35,
        height: 55,
        depth: 35,
        color: '#4ECDC4'
      },
      // Additional structures
      {
        id: 'watchtower',
        position: { x: 100, y: 1000 },
        type: 'tower',
        width: 40,
        height: 100,
        depth: 40,
        color: '#36454F',
        name: 'Watchtower'
      },
      // Jukebox - interactive music player
      {
        id: 'jukebox',
        position: { x: 500, y: 500 },
        type: 'jukebox',
        width: 80,
        height: 100,
        depth: 60,
        color: '#2C1810',
        name: 'Jukebox',
        interactive: true
      },
      // Housing District Hallway - entrance to player houses
      {
        id: 'housing-hallway',
        position: { x: 1200, y: 250 },
        type: 'building',
        width: 120,
        height: 90,
        depth: 80,
        color: '#D4A76A',
        name: 'Housing District Entrance',
        interactive: true
      }
    ];
    
    // Add 20 physical houses in the housing district (4 rows x 5 columns)
    // Wider grid layout with proper spacing
    const housingDistrictStart = { x: 1300, y: 80 };
    const houseSpacing = 130;
    const rows = 4;
    const cols = 5;
    
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const houseId = `house-${row}-${col}`;
        const houseIndex = row * cols + col;
        this.world3DObjects.push({
          id: houseId,
          position: {
            x: housingDistrictStart.x + (col * houseSpacing),
            y: housingDistrictStart.y + (row * houseSpacing)
          },
          type: 'house',
          width: 70,
          height: 80,
          depth: 60,
          color: '#8B7355', // Brown/tan house color
          name: `House ${houseIndex + 1}`,
          interactive: true,
          metadata: {
            houseSlot: houseIndex,
            accountId: null, // Will be populated when fetching house data
            ownerName: null
          }
        });
      }
    }
  }

  private setupCanvas() {
    const updateCanvasSize = () => {
      const rect = this.canvas.parentElement!.getBoundingClientRect();
      this.canvas.width = rect.width;
      this.canvas.height = rect.height;
    };
    
    updateCanvasSize();
    window.addEventListener('resize', updateCanvasSize);
    
    // Set up pixel-perfect rendering
    this.ctx.imageSmoothingEnabled = false;
  }

  // Audio methods delegate to audioPlayer
  startWalkingSound() {
    this.audioPlayer.startWalkingSound();
  }

  stopWalkingSound() {
    this.audioPlayer.stopWalkingSound();
  }

  // Method to trigger walking sound when movement occurs
  onPlayerMove() {
    this.audioPlayer.onPlayerMove();
  }

  updateGameState(players: GamePlayer[], currentPlayer: GamePlayer | null) {
    this.gameStateManager.updatePlayers(players, currentPlayer);
    
    // Update world camera to follow current player
    if (currentPlayer) {
      this.cameraWorld.x = currentPlayer.position.x;
      this.cameraWorld.y = currentPlayer.position.y;
    }
  }

  // Isometric projection utilities
  private project(worldPos: Position): { ix: number; iy: number } {
    // 2:1 isometric projection
    return {
      ix: worldPos.x - worldPos.y,
      iy: (worldPos.x + worldPos.y) / 2
    };
  }

  private worldToScreen(worldPos: Position): { x: number; y: number } {
    const projected = this.project(worldPos);
    const cameraProjected = this.project(this.cameraWorld);
    
    return {
      x: projected.ix - cameraProjected.ix + this.canvas.width / 2,
      y: projected.iy - cameraProjected.iy + this.canvas.height / 2
    };
  }

  render() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    
    // Get current player early for use in rendering
    const currentPlayer = this.gameStateManager.getCurrentPlayer();
    
    // Draw grass background
    this.drawGrassBackground();
    
    // Draw world border
    this.drawWorldBorder();
    
    // Draw pathway tunnel
    this.drawPathway();
    
    // Jukebox is now rendered as a 3D object
    
    // Draw some world landmarks as reference points
    this.drawWorldLandmarks();
    
    // Pass active crystal glows to the renderer
    this.object3DRenderer.setCrystalGlows(this.effectManager.getActiveCrystalGlows());
    
    // Draw all entities (3D objects + players) with unified depth sorting for proper occlusion
    this.object3DRenderer.drawAllEntities(
      this.ctx, 
      this.world3DObjects, 
      this.gameStateManager.getPlayers(), 
      this.worldToScreen.bind(this), 
      this.canvas.width, 
      this.canvas.height,
      // Pass player drawing function as callback
      (ctx, player, screenX, screenY) => this.playerRenderer.drawPlayer(ctx, player, screenX, screenY),
      // Pass current player for house highlighting
      currentPlayer
    );
    
    // Draw ring blasts and tip animations using effectManager
    this.effectManager.updateAndDrawRingBlasts(this.ctx, this.worldToScreen.bind(this), this.canvas.width, this.canvas.height);
    this.effectManager.updateAndDrawTipAnimations(this.ctx, this.worldToScreen.bind(this));
    
    // Draw golden ascendancy animations
    this.effectManager.updateAndDrawGoldenAscendancies(this.ctx, this.worldToScreen.bind(this));
    
    // Draw world coordinates for current player
    if (currentPlayer) {
      this.drawCoordinates(currentPlayer.position);
    }
  }

  private drawGrassBackground() {
    // Base grass color
    this.ctx.fillStyle = '#228B22';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    
    // Create seamless, infinitely repeating world-space grass pattern
    // This creates a background that's part of the world but appears stationary
    const patternSize = 40; // Size of repeating pattern units
    
    // Calculate world bounds for visible area
    const screenCorners = [
      { x: 0, y: 0 },
      { x: this.canvas.width, y: 0 },
      { x: 0, y: this.canvas.height },
      { x: this.canvas.width, y: this.canvas.height }
    ];
    
    // Convert screen corners to world space to find visible world area
    let minWorldX = Infinity, maxWorldX = -Infinity;
    let minWorldY = Infinity, maxWorldY = -Infinity;
    
    screenCorners.forEach(corner => {
      // Inverse transformation: screen to world
      const cameraProjected = this.project(this.cameraWorld);
      const screenRelativeX = corner.x - this.canvas.width / 2;
      const screenRelativeY = corner.y - this.canvas.height / 2;
      
      // Rough inverse projection (approximate)
      const worldX = this.cameraWorld.x + (screenRelativeX + screenRelativeY) / 2;
      const worldY = this.cameraWorld.y + (screenRelativeY - screenRelativeX) / 2;
      
      minWorldX = Math.min(minWorldX, worldX);
      maxWorldX = Math.max(maxWorldX, worldX);
      minWorldY = Math.min(minWorldY, worldY);
      maxWorldY = Math.max(maxWorldY, worldY);
    });
    
    // Expand bounds and snap to pattern grid
    const padding = patternSize * 2;
    minWorldX = Math.floor((minWorldX - padding) / patternSize) * patternSize;
    maxWorldX = Math.ceil((maxWorldX + padding) / patternSize) * patternSize;
    minWorldY = Math.floor((minWorldY - padding) / patternSize) * patternSize;
    maxWorldY = Math.ceil((maxWorldY + padding) / patternSize) * patternSize;
    
    // Draw repeating grass pattern in world space
    for (let worldX = minWorldX; worldX <= maxWorldX; worldX += patternSize) {
      for (let worldY = minWorldY; worldY <= maxWorldY; worldY += patternSize) {
        const screenPos = this.worldToScreen({ x: worldX, y: worldY });
        
        // Create small grass details at this world position
        // Use world coordinates to ensure pattern consistency
        const hash = Math.abs(Math.sin(worldX * 0.01 + worldY * 0.01) * 1000) % 1;
        
        if (hash > 0.7) {
          // Draw small grass tufts
          this.ctx.fillStyle = '#32CD32';
          this.ctx.beginPath();
          this.ctx.arc(screenPos.x, screenPos.y, 2, 0, Math.PI * 2);
          this.ctx.fill();
        }
        
        if (hash > 0.9) {
          // Draw occasional darker spots
          this.ctx.fillStyle = '#006400';
          this.ctx.beginPath();
          this.ctx.arc(screenPos.x + 5, screenPos.y + 3, 1, 0, Math.PI * 2);
          this.ctx.fill();
        }
      }
    }
  }

  private createGrassPattern(): CanvasPattern {
    const patternCanvas = document.createElement('canvas');
    patternCanvas.width = 40;
    patternCanvas.height = 40;
    const patternCtx = patternCanvas.getContext('2d')!;
    
    // Base grass color
    patternCtx.fillStyle = '#0F5A0F';
    patternCtx.fillRect(0, 0, 40, 40);
    
    // Add grass details
    patternCtx.fillStyle = '#228B22';
    patternCtx.beginPath();
    patternCtx.arc(8, 20, 2, 0, Math.PI * 2);
    patternCtx.fill();
    
    patternCtx.fillStyle = '#32CD32';
    patternCtx.beginPath();
    patternCtx.arc(32, 28, 1, 0, Math.PI * 2);
    patternCtx.fill();
    
    patternCtx.fillStyle = '#006400';
    patternCtx.beginPath();
    patternCtx.arc(16, 8, 1, 0, Math.PI * 2);
    patternCtx.fill();
    
    return this.ctx.createPattern(patternCanvas, 'repeat')!;
  }


  private drawWorldBorder() {
    // Draw world border as an isometric rectangle using actual playable boundaries
    // Players can move from BORDER_MARGIN to MAX_POSITION (not the full world size)
    const borderCorners = [
      this.worldToScreen({ x: PLAYER.BORDER_MARGIN, y: PLAYER.BORDER_MARGIN }),
      this.worldToScreen({ x: PLAYER.MAX_POSITION_X, y: PLAYER.BORDER_MARGIN }),
      this.worldToScreen({ x: PLAYER.MAX_POSITION_X, y: PLAYER.MAX_POSITION_Y }),
      this.worldToScreen({ x: PLAYER.BORDER_MARGIN, y: PLAYER.MAX_POSITION_Y })
    ];
    
    this.ctx.strokeStyle = '#00FF00';
    this.ctx.lineWidth = 4;
    this.ctx.beginPath();
    this.ctx.moveTo(borderCorners[0].x, borderCorners[0].y);
    borderCorners.forEach(corner => this.ctx.lineTo(corner.x, corner.y));
    this.ctx.closePath();
    this.ctx.stroke();
  }

  private drawWorldLandmarks() {
    // Draw some trees/rocks as reference points
    const landmarks = [
      { x: 100, y: 100, type: 'tree' },
      { x: 300, y: 200, type: 'rock' },
      { x: 500, y: 100, type: 'tree' },
      { x: 200, y: 400, type: 'tree' },
      { x: 600, y: 300, type: 'rock' },
    ];
    
    landmarks.forEach(landmark => {
      const screenPos = this.worldToScreen({ x: landmark.x, y: landmark.y });
      
      // Skip if off-screen
      if (screenPos.x < -50 || screenPos.x > this.canvas.width + 50 || 
          screenPos.y < -50 || screenPos.y > this.canvas.height + 50) {
        return;
      }
      
      if (landmark.type === 'tree') {
        // Draw a simple tree
        this.ctx.fillStyle = '#228B22';
        this.ctx.fillRect(screenPos.x - 5, screenPos.y - 20, 10, 20);
        this.ctx.fillStyle = '#0F5A0F';
        this.ctx.beginPath();
        this.ctx.arc(screenPos.x, screenPos.y - 25, 15, 0, Math.PI * 2);
        this.ctx.fill();
      } else if (landmark.type === 'rock') {
        // Draw a rock
        this.ctx.fillStyle = '#696969';
        this.ctx.beginPath();
        this.ctx.arc(screenPos.x, screenPos.y, 12, 0, Math.PI * 2);
        this.ctx.fill();
      } else if (landmark.type === 'spawn') {
        // Draw spawn point marker
        this.ctx.strokeStyle = '#FFD700';
        this.ctx.lineWidth = 2;
        this.ctx.beginPath();
        this.ctx.arc(screenPos.x, screenPos.y, 20, 0, Math.PI * 2);
        this.ctx.stroke();
        this.ctx.fillStyle = '#FFD700';
        this.ctx.font = '10px "Courier New", monospace';
        this.ctx.textAlign = 'center';
        this.ctx.fillText('SPAWN', screenPos.x, screenPos.y - 25);
      }
    });
  }

  private drawPathway() {
    // Pathway on the right wall at x=2000, centered vertically
    const pathwayX = 2000;
    const pathwayY = 1000; // Center of world (2000/2 = 1000)
    const pathwayWidth = 100;
    const pathwayHeight = 200;
    
    // Convert to screen coordinates using isometric projection
    const screenCenter = this.worldToScreen({ x: pathwayX, y: pathwayY });
    
    // Check if current player is in portal area
    const currentPlayer = this.gameStateManager.getCurrentPlayer();
    const playerInPortal = currentPlayer && 
      this.checkPathwayCollision(currentPlayer.position);
    
    // Draw tunnel entrance as an isometric rectangle
    const corners = [
      this.worldToScreen({ x: pathwayX - pathwayWidth/2, y: pathwayY - pathwayHeight/2 }),
      this.worldToScreen({ x: pathwayX + pathwayWidth/2, y: pathwayY - pathwayHeight/2 }),
      this.worldToScreen({ x: pathwayX + pathwayWidth/2, y: pathwayY + pathwayHeight/2 }),
      this.worldToScreen({ x: pathwayX - pathwayWidth/2, y: pathwayY + pathwayHeight/2 })
    ];
    
    // Only draw if visible on screen
    const minX = Math.min(...corners.map(c => c.x));
    const maxX = Math.max(...corners.map(c => c.x));
    const minY = Math.min(...corners.map(c => c.y));
    const maxY = Math.max(...corners.map(c => c.y));
    
    if (maxX >= -50 && minX <= this.canvas.width + 50 &&
        maxY >= -50 && minY <= this.canvas.height + 50) {
      
      // Draw tunnel entrance (darker rectangle with border)
      this.ctx.fillStyle = '#001100';
      this.ctx.beginPath();
      this.ctx.moveTo(corners[0].x, corners[0].y);
      corners.forEach(corner => this.ctx.lineTo(corner.x, corner.y));
      this.ctx.closePath();
      this.ctx.fill();
      
      // Draw tunnel border - change color if player is inside
      this.ctx.strokeStyle = playerInPortal ? '#FFFF00' : '#00FFFF';
      this.ctx.lineWidth = 3;
      this.ctx.stroke();
      
      // Draw "PORTAL" text
      this.ctx.fillStyle = playerInPortal ? '#FFFF00' : '#00FFFF';
      this.ctx.font = '16px "Courier New", monospace';
      this.ctx.textAlign = 'center';
      this.ctx.fillText('PORTAL', screenCenter.x, screenCenter.y - 20);
      
      // Draw instruction text based on player position
      this.ctx.font = '10px "Courier New", monospace';
      if (playerInPortal) {
        this.ctx.fillText('PRESS E', screenCenter.x, screenCenter.y);
        this.ctx.fillText('TO ENTER', screenCenter.x, screenCenter.y + 12);
      } else {
        this.ctx.fillText('WALK IN', screenCenter.x, screenCenter.y + 10);
      }
    }
  }

  // drawJukebox method removed - jukebox is now rendered as a 3D object

  checkJukeboxCollision(position: Position): boolean {
    // Find the jukebox 3D object
    const jukebox = this.world3DObjects.find(obj => obj.id === 'jukebox');
    if (!jukebox) return false;
    
    return position.x >= jukebox.position.x - jukebox.width/2 &&
           position.x <= jukebox.position.x + jukebox.width/2 &&
           position.y >= jukebox.position.y - jukebox.height/2 &&
           position.y <= jukebox.position.y + jukebox.height/2;
  }

  checkHouseCollision(position: Position): boolean {
    // Check if player is near any house
    return this.getNearbyHouse(position) !== null;
  }

  getNearbyHouse(position: Position): Pseudo3DObject | null {
    // Find all house objects and check if player is within interaction range
    const interactionRange = 60; // Pixels within which player can interact
    
    for (const obj of this.world3DObjects) {
      if (obj.type === 'house') {
        // Check if player is within interaction range of this house
        const dx = position.x - obj.position.x;
        const dy = position.y - obj.position.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance <= interactionRange) {
          return obj;
        }
      }
    }
    
    return null;
  }

  setCurrentPlayerId(playerId: string | null) {
    this.object3DRenderer.setCurrentPlayerId(playerId);
  }

  /**
   * Check if a position would collide with solid world objects
   * Buildings, towers, crystals are solid (can't walk through)
   * Platforms are walkable (can walk on)
   */
  checkWorldObjectCollision(newPos: Position, playerSize: number = 24): boolean {
    const playerHalfSize = playerSize / 2;
    
    for (const obj of this.world3DObjects) {
      // Skip walkable objects
      if (this.isObjectWalkable(obj)) {
        continue;
      }
      
      // Calculate object collision box
      const objHalfWidth = obj.width / 2;
      const objHalfDepth = (obj.depth || obj.width) / 2;
      
      // Check if player bounding box intersects with object bounding box
      const playerLeft = newPos.x - playerHalfSize;
      const playerRight = newPos.x + playerHalfSize;
      const playerTop = newPos.y - playerHalfSize;
      const playerBottom = newPos.y + playerHalfSize;
      
      const objLeft = obj.position.x - objHalfWidth;
      const objRight = obj.position.x + objHalfWidth;
      const objTop = obj.position.y - objHalfDepth;
      const objBottom = obj.position.y + objHalfDepth;
      
      // AABB collision detection
      if (playerLeft < objRight && playerRight > objLeft &&
          playerTop < objBottom && playerBottom > objTop) {
        return true; // Collision detected
      }
    }
    
    return false; // No collision
  }

  /**
   * Determine if an object can be walked through/on
   * Platforms are walkable, buildings/towers/crystals are not
   */
  private isObjectWalkable(obj: Pseudo3DObject): boolean {
    switch (obj.type) {
      case 'platform':
      case 'house':
        return true; // Tables/platforms/houses can be walked on/through
      case 'building':
      case 'tower':
      case 'crystal':
      case 'monument':
      case 'jukebox':
        return false; // These are solid obstacles
      default:
        return false; // Default to solid for safety
    }
  }

  // Jukebox modal state management
  setJukeboxModalListener(listener: (visible: boolean) => void) {
    this.jukeboxModalListener = listener;
  }

  showJukeboxModal() {
    this.jukeboxModalVisible = true;
    this.jukeboxModalListener?.(true);
  }

  hideJukeboxModal() {
    this.jukeboxModalVisible = false;
    this.jukeboxModalListener?.(false);
  }

  isJukeboxModalVisible(): boolean {
    return this.jukeboxModalVisible;
  }

  toggleJukeboxModal() {
    this.jukeboxModalVisible = !this.jukeboxModalVisible;
    this.jukeboxModalListener?.(this.jukeboxModalVisible);
  }

  checkPathwayCollision(position: Position): boolean {
    // Pathway area: right wall at x=2000, centered at y=1000
    const pathwayX = 2000;
    const pathwayY = 1000;
    const pathwayWidth = 100;
    const pathwayHeight = 200;
    
    return position.x >= pathwayX - pathwayWidth/2 &&
           position.x <= pathwayX + pathwayWidth/2 &&
           position.y >= pathwayY - pathwayHeight/2 &&
           position.y <= pathwayY + pathwayHeight/2;
  }

  private drawCoordinates(position: Position) {
    this.ctx.fillStyle = '#00FF00';
    this.ctx.font = '12px "Courier New", monospace';
    this.ctx.textAlign = 'right';
    this.ctx.fillText(
      `COORDS: ${Math.floor(position.x)},${Math.floor(position.y)}`,
      this.canvas.width - 10,
      20
    );
  }

  startRenderLoop() {
    const renderFrame = () => {
      this.render();
      this.animationId = requestAnimationFrame(renderFrame);
    };
    renderFrame();
  }

  stopRenderLoop() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  triggerRingBlast(position: Position, walletAddress?: string) {
    this.effectManager.triggerRingBlast(position, walletAddress, this.world3DObjects, this.gameStateManager.getPlayers());
  }

  // Method to handle ring blasts from other players (via network)
  handleNetworkRingBlast(position: Position, walletAddress?: string) {
    this.effectManager.handleNetworkRingBlast(position, this.gameStateManager.getPlayers(), walletAddress, this.world3DObjects);
  }

  // Method to detect which player is at a given screen position
  getPlayerAtScreenPosition(screenX: number, screenY: number): GamePlayer | null {
    return this.playerRenderer.getPlayerAtScreenPosition(this.gameStateManager.getPlayers(), screenX, screenY, this.worldToScreen.bind(this));
  }

  // Method to detect which building is at a given screen position
  getBuildingAtScreenPosition(screenX: number, screenY: number): Pseudo3DObject | null {
    for (const building of this.world3DObjects) {
      // Convert building world position to screen position
      const screenPos = this.worldToScreen(building.position);
      
      // Calculate building bounds on screen based on its width and height
      const halfWidth = building.width / 2;
      const halfHeight = building.height / 2;
      
      // Check if click is within building bounds
      if (screenX >= screenPos.x - halfWidth &&
          screenX <= screenPos.x + halfWidth &&
          screenY >= screenPos.y - halfHeight &&
          screenY <= screenPos.y + halfHeight) {
        return building;
      }
    }
    
    return null;
  }

  // Tip animation methods delegate to effectManager
  triggerTipAnimation(fromPlayer: string, toPlayer: string, amount: string, position: Position) {
    this.effectManager.triggerTipAnimation(fromPlayer, toPlayer, amount, position);
  }

  // Global Jukebox WebSocket Event Handlers - for multiverse-wide music sharing

  handleJukeboxSongStart(songData: any) {
    // Delegate to AudioPlayer for global music playback
    console.log('🎵 GameEngine: Jukebox song started globally');
    this.audioPlayer.startJukeboxSong(songData);
  }

  handleJukeboxSongEnd(songData: any) {
    // Delegate to AudioPlayer to stop global music playback  
    console.log('🎵 GameEngine: Jukebox song ended globally');
    this.audioPlayer.stopJukeboxSong();
  }

  handleJukeboxQueueUpdate(queueData: any) {
    // Handle queue updates - could be used for UI sync or notifications
    console.log('🎵 GameEngine: Jukebox queue updated globally', queueData);
    // For now, just log - could be extended for UI sync if needed
  }

  // Housing system methods
  getHouseObjects(): Pseudo3DObject[] {
    return this.world3DObjects.filter(obj => obj.type === 'house');
  }

  updateHouseMetadata(houseSlot: number, accountId: string | null, ownerName: string | null) {
    const house = this.world3DObjects.find(obj => obj.type === 'house' && obj.metadata?.houseSlot === houseSlot);
    if (house && house.metadata) {
      house.metadata.accountId = accountId;
      house.metadata.ownerName = ownerName;
    }
  }

  destroy() {
    this.stopRenderLoop();
    // Clean up all managers
    this.audioPlayer.destroy();
    this.effectManager.destroy();
  }
}
