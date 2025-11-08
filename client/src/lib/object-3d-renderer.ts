import type { Position, CrystalGlow } from './game';

/**
 * Pseudo3DObject represents a 3D-looking structure in the game world
 */
export interface Pseudo3DObject {
  id: string;
  position: Position;
  type: 'building' | 'tower' | 'platform' | 'monument' | 'crystal' | 'jukebox' | 'house';
  width: number;
  height: number;
  depth: number;
  color: string;
  name?: string;
  interactive?: boolean;
  metadata?: {
    houseSlot?: number;
    accountId?: string | null;
    ownerName?: string | null;
  };
}

/**
 * Unified entity type for depth sorting both 3D objects and players
 */
interface DepthEntity {
  id: string;
  kind: 'object' | 'player';
  position: { x: number; y: number };
  footprint: { width: number; depth: number };
  heightPx: number;
  data: any; // Original object or player data
  draw: (ctx: CanvasRenderingContext2D, screenX: number, screenY: number) => void;
}

/**
 * Object3DRenderer handles rendering of pseudo-3D objects using isometric projection
 * and sprite stacking techniques to create depth illusion
 */
export class Object3DRenderer {
  private currentPlayerId: string | null = null;
  private crystalGlows: CrystalGlow[] = [];
  
  setCurrentPlayerId(playerId: string | null) {
    this.currentPlayerId = playerId;
  }

  setCrystalGlows(glows: CrystalGlow[]) {
    this.crystalGlows = glows;
  }
  
  /**
   * Project 3D vertices to ground shadow using light source from top-left
   * Returns array of projected shadow points that match actual 3D geometry
   */
  private projectVertices3DToShadow(vertices: {x: number, y: number, z: number}[], lightDirection: {x: number, y: number, z: number}) {
    const shadowPoints: {x: number, y: number}[] = [];
    
    vertices.forEach(vertex => {
      // Calculate intersection of light ray with ground plane (z = 0)
      // Ray: vertex + t * lightDirection, where z = 0
      const t = -vertex.z / lightDirection.z;
      const shadowX = vertex.x + t * lightDirection.x;
      const shadowY = vertex.y + t * lightDirection.y;
      
      shadowPoints.push({ x: shadowX, y: shadowY });
    });
    
    return shadowPoints;
  }
  
  /**
   * Draw shadow polygon from projected 3D vertices
   */
  private drawGeometricShadow(ctx: CanvasRenderingContext2D, shadowPoints: {x: number, y: number}[], screenX: number, screenY: number) {
    if (shadowPoints.length < 3) return;
    
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.beginPath();
    ctx.moveTo(screenX + shadowPoints[0].x, screenY + shadowPoints[0].y);
    
    for (let i = 1; i < shadowPoints.length; i++) {
      ctx.lineTo(screenX + shadowPoints[i].x, screenY + shadowPoints[i].y);
    }
    
    ctx.closePath();
    ctx.fill();
  }
  
  /**
   * Draw a pseudo-3D building with walls, roofing, and shadows
   */
  private drawBuilding(ctx: CanvasRenderingContext2D, obj: Pseudo3DObject, screenX: number, screenY: number) {
    const { width, height, depth, color } = obj;
    
    // Calculate isometric offsets
    const isoDepthX = depth * 0.5;
    const isoDepthY = depth * 0.25;
    
    ctx.save();
    
    // Define 3D vertices of the building (isometric cube)
    const buildingVertices = [
      // Bottom face
      { x: -width/2, y: -depth/2, z: height/2 },  // bottom-front-left
      { x: width/2, y: -depth/2, z: height/2 },   // bottom-front-right
      { x: width/2, y: depth/2, z: height/2 },    // bottom-back-right
      { x: -width/2, y: depth/2, z: height/2 },   // bottom-back-left
      // Top face
      { x: -width/2, y: -depth/2, z: -height/2 }, // top-front-left
      { x: width/2, y: -depth/2, z: -height/2 },  // top-front-right
      { x: width/2, y: depth/2, z: -height/2 },   // top-back-right
      { x: -width/2, y: depth/2, z: -height/2 }   // top-back-left
    ];
    
    // Light direction from top-left (normalized vector)
    const lightDirection = { x: 1, y: 0.5, z: -1.2 };
    
    // Project 3D vertices to shadow
    const shadowPoints = this.projectVertices3DToShadow(buildingVertices, lightDirection);
    
    // Draw geometric shadow matching actual building shape
    this.drawGeometricShadow(ctx, shadowPoints, screenX, screenY);
    
    // Draw main building face (front)
    ctx.fillStyle = color;
    ctx.fillRect(screenX - width/2, screenY - height/2, width, height);
    
    // Draw right side wall (darker)
    const sideColor = this.darkenColor(color, 0.3);
    ctx.fillStyle = sideColor;
    ctx.beginPath();
    ctx.moveTo(screenX + width/2, screenY - height/2);
    ctx.lineTo(screenX + width/2 + isoDepthX, screenY - height/2 - isoDepthY);
    ctx.lineTo(screenX + width/2 + isoDepthX, screenY + height/2 - isoDepthY);
    ctx.lineTo(screenX + width/2, screenY + height/2);
    ctx.closePath();
    ctx.fill();
    
    // Draw top roof (lighter)
    const roofColor = this.lightenColor(color, 0.2);
    ctx.fillStyle = roofColor;
    ctx.beginPath();
    ctx.moveTo(screenX - width/2, screenY - height/2);
    ctx.lineTo(screenX - width/2 + isoDepthX, screenY - height/2 - isoDepthY);
    ctx.lineTo(screenX + width/2 + isoDepthX, screenY - height/2 - isoDepthY);
    ctx.lineTo(screenX + width/2, screenY - height/2);
    ctx.closePath();
    ctx.fill();
    
    // Add building details
    this.addBuildingDetails(ctx, screenX, screenY, width, height);
    
    ctx.restore();
  }

  /**
   * Draw a house with door, windows, and roof
   */
  private drawHouse(ctx: CanvasRenderingContext2D, obj: Pseudo3DObject, screenX: number, screenY: number) {
    const { width, height, depth } = obj;
    
    // Determine house color based on ownership
    let houseColor = obj.color || '#8B7355'; // Default brown
    const isPlayerHouse = obj.metadata?.accountId === this.currentPlayerId;
    const isUnclaimed = !obj.metadata?.accountId;
    
    if (isPlayerHouse) {
      // Player's house: bright golden glow
      houseColor = '#DAA520';
    } else if (isUnclaimed) {
      // Unclaimed house: gray
      houseColor = '#6B6B6B';
    }
    // else: owned by someone else, use default brown
    
    // Calculate isometric offsets
    const isoDepthX = depth * 0.5;
    const isoDepthY = depth * 0.25;
    
    ctx.save();
    
    // Define 3D vertices (same as building)
    const houseVertices = [
      { x: -width/2, y: -depth/2, z: height/2 },
      { x: width/2, y: -depth/2, z: height/2 },
      { x: width/2, y: depth/2, z: height/2 },
      { x: -width/2, y: depth/2, z: height/2 },
      { x: -width/2, y: -depth/2, z: -height/2 },
      { x: width/2, y: -depth/2, z: -height/2 },
      { x: width/2, y: depth/2, z: -height/2 },
      { x: -width/2, y: depth/2, z: -height/2 }
    ];
    
    const lightDirection = { x: 1, y: 0.5, z: -1.2 };
    const shadowPoints = this.projectVertices3DToShadow(houseVertices, lightDirection);
    this.drawGeometricShadow(ctx, shadowPoints, screenX, screenY);
    
    // Draw main house face (front)
    ctx.fillStyle = houseColor;
    ctx.fillRect(screenX - width/2, screenY - height/2, width, height);
    
    // Draw door
    const doorWidth = width * 0.3;
    const doorHeight = height * 0.4;
    ctx.fillStyle = '#4A2511';
    ctx.fillRect(screenX - doorWidth/2, screenY + height/2 - doorHeight, doorWidth, doorHeight);
    
    // Draw windows
    const windowSize = width * 0.15;
    ctx.fillStyle = '#87CEEB';
    // Left window
    ctx.fillRect(screenX - width/3, screenY - height/4, windowSize, windowSize);
    // Right window
    ctx.fillRect(screenX + width/3 - windowSize, screenY - height/4, windowSize, windowSize);
    
    // Draw right side wall (darker)
    const sideColor = this.darkenColor(houseColor, 0.3);
    ctx.fillStyle = sideColor;
    ctx.beginPath();
    ctx.moveTo(screenX + width/2, screenY - height/2);
    ctx.lineTo(screenX + width/2 + isoDepthX, screenY - height/2 - isoDepthY);
    ctx.lineTo(screenX + width/2 + isoDepthX, screenY + height/2 - isoDepthY);
    ctx.lineTo(screenX + width/2, screenY + height/2);
    ctx.closePath();
    ctx.fill();
    
    // Draw roof (triangular, darker red/brown)
    const roofColor = '#8B4513';
    ctx.fillStyle = roofColor;
    ctx.beginPath();
    ctx.moveTo(screenX - width/2, screenY - height/2);
    ctx.lineTo(screenX, screenY - height/2 - 20); // roof peak
    ctx.lineTo(screenX + width/2, screenY - height/2);
    ctx.closePath();
    ctx.fill();
    
    // Draw roof right side
    ctx.fillStyle = this.darkenColor(roofColor, 0.2);
    ctx.beginPath();
    ctx.moveTo(screenX + width/2, screenY - height/2);
    ctx.lineTo(screenX, screenY - height/2 - 20);
    ctx.lineTo(screenX + isoDepthX, screenY - height/2 - 20 - isoDepthY);
    ctx.lineTo(screenX + width/2 + isoDepthX, screenY - height/2 - isoDepthY);
    ctx.closePath();
    ctx.fill();
    
    ctx.restore();
  }
  
  /**
   * Draw a tall tower with cylindrical appearance
   */
  private drawTower(ctx: CanvasRenderingContext2D, obj: Pseudo3DObject, screenX: number, screenY: number) {
    const { width, height, color } = obj;
    const radius = width / 2;
    
    ctx.save();
    
    // Define 3D vertices of the cylindrical tower (circular cross-sections)
    const segments = 16; // Number of segments for cylinder approximation
    const towerVertices: {x: number, y: number, z: number}[] = [];
    
    // Generate vertices for bottom and top circles
    for (let i = 0; i < segments; i++) {
      const angle = (i / segments) * 2 * Math.PI;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      
      // Bottom circle
      towerVertices.push({ x, y, z: height/2 });
      // Top circle
      towerVertices.push({ x, y, z: -height/2 });
    }
    
    // Light direction from top-left (normalized vector)
    const lightDirection = { x: 1, y: 0.5, z: -1.2 };
    
    // Project 3D vertices to shadow
    const shadowPoints = this.projectVertices3DToShadow(towerVertices, lightDirection);
    
    // Draw geometric shadow matching actual cylindrical tower shape
    this.drawGeometricShadow(ctx, shadowPoints, screenX, screenY);
    
    // Draw tower base (cylinder bottom)
    ctx.fillStyle = this.darkenColor(color, 0.3);
    ctx.beginPath();
    ctx.ellipse(screenX, screenY + height/2, radius, radius * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Draw tower body (rectangle)
    ctx.fillStyle = color;
    ctx.fillRect(screenX - radius, screenY - height/2, width, height);
    
    // Draw tower top (cylinder top)
    ctx.fillStyle = this.lightenColor(color, 0.2);
    ctx.beginPath();
    ctx.ellipse(screenX, screenY - height/2, radius, radius * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    
    // Add tower details
    this.addTowerDetails(ctx, screenX, screenY, radius, height);
    
    ctx.restore();
  }
  
  /**
   * Draw an elevated platform with supports
   */
  private drawPlatform(ctx: CanvasRenderingContext2D, obj: Pseudo3DObject, screenX: number, screenY: number) {
    const { width, height, depth, color } = obj;
    const supportHeight = height * 0.7;
    const platformHeight = height * 0.3;
    
    ctx.save();
    
    // Define 3D vertices of the platform structure (platform + supports)
    const platformVertices: {x: number, y: number, z: number}[] = [];
    
    // Platform surface (rectangular platform at top)
    const platformTop = -height/2 + platformHeight;
    platformVertices.push(
      { x: -width/2, y: -depth/2, z: platformTop },    // platform corners
      { x: width/2, y: -depth/2, z: platformTop },
      { x: width/2, y: depth/2, z: platformTop },
      { x: -width/2, y: depth/2, z: platformTop }
    );
    
    // Support pillars (cylindrical supports)
    const supportRadius = 4;
    const supportPositions = [
      { x: -width/3, y: -depth/3 },
      { x: width/3, y: -depth/3 },
      { x: width/3, y: depth/3 },
      { x: -width/3, y: depth/3 }
    ];
    
    // Add vertices for each support pillar
    supportPositions.forEach(pos => {
      // Support base and top
      platformVertices.push(
        { x: pos.x - supportRadius, y: pos.y, z: height/2 },     // base
        { x: pos.x + supportRadius, y: pos.y, z: height/2 },
        { x: pos.x, y: pos.y - supportRadius, z: height/2 },
        { x: pos.x, y: pos.y + supportRadius, z: height/2 },
        { x: pos.x - supportRadius, y: pos.y, z: platformTop },  // top
        { x: pos.x + supportRadius, y: pos.y, z: platformTop },
        { x: pos.x, y: pos.y - supportRadius, z: platformTop },
        { x: pos.x, y: pos.y + supportRadius, z: platformTop }
      );
    });
    
    // Light direction from top-left (normalized vector)
    const lightDirection = { x: 1, y: 0.5, z: -1.2 };
    
    // Project 3D vertices to shadow
    const shadowPoints = this.projectVertices3DToShadow(platformVertices, lightDirection);
    
    // Draw geometric shadow matching actual platform structure
    this.drawGeometricShadow(ctx, shadowPoints, screenX, screenY);
    
    // Draw supports
    const supportWidth = 8;
    const renderSupportPositions = [
      { x: screenX - width/3, y: screenY },
      { x: screenX + width/3, y: screenY },
      { x: screenX, y: screenY - depth/3 },
      { x: screenX, y: screenY + depth/3 }
    ];
    
    ctx.fillStyle = this.darkenColor(color, 0.4);
    renderSupportPositions.forEach(pos => {
      ctx.fillRect(pos.x - supportWidth/2, pos.y - supportHeight/2, supportWidth, supportHeight);
    });
    
    // Draw platform surface (isometric)
    const isoDepthX = depth * 0.5;
    const isoDepthY = depth * 0.25;
    
    // Platform top
    ctx.fillStyle = this.lightenColor(color, 0.3);
    ctx.beginPath();
    ctx.moveTo(screenX - width/2, screenY - supportHeight/2);
    ctx.lineTo(screenX - width/2 + isoDepthX, screenY - supportHeight/2 - isoDepthY);
    ctx.lineTo(screenX + width/2 + isoDepthX, screenY - supportHeight/2 - isoDepthY);
    ctx.lineTo(screenX + width/2, screenY - supportHeight/2);
    ctx.closePath();
    ctx.fill();
    
    // Platform edge
    ctx.fillStyle = color;
    ctx.fillRect(screenX - width/2, screenY - supportHeight/2, width, platformHeight);
    
    ctx.restore();
  }
  
  /**
   * Draw a mystical crystal formation
   */
  private drawCrystal(ctx: CanvasRenderingContext2D, obj: Pseudo3DObject, screenX: number, screenY: number) {
    const { width, height, color } = obj;
    
    ctx.save();
    
    // Define 3D vertices of the faceted crystal geometry
    const crystalVertices: {x: number, y: number, z: number}[] = [];
    const baseRadius = width / 2;
    
    // Crystal structure: hexagonal base with pointed top
    const hexPoints = 6;
    
    // Bottom hexagon vertices
    for (let i = 0; i < hexPoints; i++) {
      const angle = (i / hexPoints) * 2 * Math.PI;
      const x = Math.cos(angle) * baseRadius;
      const y = Math.sin(angle) * baseRadius;
      crystalVertices.push({ x, y, z: height/2 }); // base points
    }
    
    // Middle hexagon vertices (slightly smaller)
    const midRadius = baseRadius * 0.8;
    const midHeight = height * 0.2;
    for (let i = 0; i < hexPoints; i++) {
      const angle = (i / hexPoints) * 2 * Math.PI;
      const x = Math.cos(angle) * midRadius;
      const y = Math.sin(angle) * midRadius;
      crystalVertices.push({ x, y, z: midHeight }); // middle points
    }
    
    // Top point of crystal
    crystalVertices.push({ x: 0, y: 0, z: -height/2 }); // apex
    
    // Light direction from top-left (normalized vector)
    const lightDirection = { x: 1, y: 0.5, z: -1.2 };
    
    // Project 3D vertices to shadow
    const shadowPoints = this.projectVertices3DToShadow(crystalVertices, lightDirection);
    
    // Draw geometric shadow matching actual faceted crystal shape
    this.drawGeometricShadow(ctx, shadowPoints, screenX, screenY);
    
    // Draw crystal with multiple facets
    const points = [
      { x: screenX, y: screenY - height/2 }, // top
      { x: screenX - width/4, y: screenY - height/4 },
      { x: screenX - width/2, y: screenY + height/4 },
      { x: screenX, y: screenY + height/2 }, // bottom
      { x: screenX + width/2, y: screenY + height/4 },
      { x: screenX + width/4, y: screenY - height/4 }
    ];
    
    // Draw crystal facets with different lighting
    const facets = [
      { points: [0, 1, 5], brightness: 0.3 }, // top-left
      { points: [0, 5, 4], brightness: 0.1 }, // top-right  
      { points: [1, 2, 3], brightness: -0.2 }, // left
      { points: [5, 4, 3], brightness: -0.1 }, // right
      { points: [1, 3, 5], brightness: -0.3 } // bottom
    ];
    
    facets.forEach(facet => {
      ctx.fillStyle = this.adjustBrightness(color, facet.brightness);
      ctx.beginPath();
      ctx.moveTo(points[facet.points[0]].x, points[facet.points[0]].y);
      facet.points.slice(1).forEach(pointIndex => {
        ctx.lineTo(points[pointIndex].x, points[pointIndex].y);
      });
      ctx.closePath();
      ctx.fill();
    });
    
    // Check if this crystal is glowing (from ring blast interaction)
    const activeGlow = this.crystalGlows.find(glow => glow.crystalId === obj.id);
    
    // Add crystal glow effect
    let glowRadius = width;
    let glowIntensity = 0.5; // Base intensity (0x80 in hex)
    
    if (activeGlow) {
      const now = Date.now();
      const elapsed = now - activeGlow.startTime;
      const progress = elapsed / activeGlow.duration;
      const fadeAlpha = 1.0 - progress;
      
      // Pulsing effect - creates a magical shimmer
      const pulseTime = now / 200; // Pulse period
      const pulse = Math.sin(pulseTime) * 0.5 + 0.5; // Oscillates between 0 and 1
      
      // Enhanced glow when active
      glowRadius = width * (1.5 + pulse * 0.5) * activeGlow.intensity;
      glowIntensity = (0.7 + pulse * 0.3) * fadeAlpha * activeGlow.intensity;
      
      // Add extra bright center glow
      const centerGradient = ctx.createRadialGradient(
        screenX, screenY, 0,
        screenX, screenY, glowRadius * 0.3
      );
      centerGradient.addColorStop(0, `rgba(255, 255, 255, ${glowIntensity * 0.8})`);
      centerGradient.addColorStop(1, `${color}${Math.floor(glowIntensity * 255).toString(16).padStart(2, '0')}`);
      
      ctx.fillStyle = centerGradient;
      ctx.beginPath();
      ctx.arc(screenX, screenY, glowRadius * 0.3, 0, Math.PI * 2);
      ctx.fill();
      
      // Add energy particles around glowing crystal
      const particleCount = 8;
      for (let i = 0; i < particleCount; i++) {
        const angle = (i / particleCount) * Math.PI * 2 + (pulseTime * 0.5);
        const distance = glowRadius * 0.6;
        const particleX = screenX + Math.cos(angle) * distance;
        const particleY = screenY + Math.sin(angle) * distance;
        const particleAlpha = (pulse * 0.5 + 0.3) * fadeAlpha;
        
        ctx.fillStyle = `rgba(255, 255, 255, ${particleAlpha})`;
        ctx.beginPath();
        ctx.arc(particleX, particleY, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    
    // Main glow gradient
    const gradient = ctx.createRadialGradient(screenX, screenY, 0, screenX, screenY, glowRadius);
    gradient.addColorStop(0, `${color}${Math.floor(glowIntensity * 255).toString(16).padStart(2, '0')}`);
    gradient.addColorStop(0.5, `${color}${Math.floor(glowIntensity * 128).toString(16).padStart(2, '0')}`);
    gradient.addColorStop(1, `${color}00`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(screenX, screenY, glowRadius, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.restore();
  }
  
  /**
   * Draw a monument with decorative elements
   */
  private drawMonument(ctx: CanvasRenderingContext2D, obj: Pseudo3DObject, screenX: number, screenY: number) {
    const { width, height, color } = obj;
    
    ctx.save();
    
    // Define 3D vertices of the monument structure (base + pillar + top)
    const monumentVertices: {x: number, y: number, z: number}[] = [];
    
    // Base platform (larger rectangular base)
    const baseWidth = width + 20;
    const baseDepth = width + 20;
    const baseHeight = 10;
    monumentVertices.push(
      { x: -baseWidth/2, y: -baseDepth/2, z: height/2 },         // base corners
      { x: baseWidth/2, y: -baseDepth/2, z: height/2 },
      { x: baseWidth/2, y: baseDepth/2, z: height/2 },
      { x: -baseWidth/2, y: baseDepth/2, z: height/2 },
      { x: -baseWidth/2, y: -baseDepth/2, z: height/2 - baseHeight },  // base bottom
      { x: baseWidth/2, y: -baseDepth/2, z: height/2 - baseHeight },
      { x: baseWidth/2, y: baseDepth/2, z: height/2 - baseHeight },
      { x: -baseWidth/2, y: baseDepth/2, z: height/2 - baseHeight }
    );
    
    // Main pillar (rectangular column)
    monumentVertices.push(
      { x: -width/2, y: -width/2, z: height/2 - baseHeight },    // pillar base
      { x: width/2, y: -width/2, z: height/2 - baseHeight },
      { x: width/2, y: width/2, z: height/2 - baseHeight },
      { x: -width/2, y: width/2, z: height/2 - baseHeight },
      { x: -width/2, y: -width/2, z: -height/2 },                // pillar top
      { x: width/2, y: -width/2, z: -height/2 },
      { x: width/2, y: width/2, z: -height/2 },
      { x: -width/2, y: width/2, z: -height/2 }
    );
    
    // Light direction from top-left (normalized vector)
    const lightDirection = { x: 1, y: 0.5, z: -1.2 };
    
    // Project 3D vertices to shadow
    const shadowPoints = this.projectVertices3DToShadow(monumentVertices, lightDirection);
    
    // Draw geometric shadow matching actual monument structure
    this.drawGeometricShadow(ctx, shadowPoints, screenX, screenY);
    
    // Draw base platform
    ctx.fillStyle = this.darkenColor(color, 0.2);
    ctx.fillRect(screenX - width/2 - 10, screenY + height/2 - 10, width + 20, 20);
    
    // Draw main monument pillar
    ctx.fillStyle = color;
    ctx.fillRect(screenX - width/2, screenY - height/2, width, height);
    
    // Draw top decorative element
    ctx.fillStyle = this.lightenColor(color, 0.3);
    ctx.beginPath();
    ctx.moveTo(screenX - width/2 - 5, screenY - height/2);
    ctx.lineTo(screenX, screenY - height/2 - 15);
    ctx.lineTo(screenX + width/2 + 5, screenY - height/2);
    ctx.closePath();
    ctx.fill();
    
    // Add inscription lines
    ctx.strokeStyle = this.darkenColor(color, 0.5);
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const y = screenY - height/4 + (i * 15);
      ctx.beginPath();
      ctx.moveTo(screenX - width/3, y);
      ctx.lineTo(screenX + width/3, y);
      ctx.stroke();
    }
    
    ctx.restore();
  }
  
  /**
   * Draw a 3D jukebox with isometric depth and interactive elements
   */
  private drawJukebox(ctx: CanvasRenderingContext2D, obj: Pseudo3DObject, screenX: number, screenY: number) {
    const { width, height, depth, color } = obj;
    
    // Calculate isometric offsets
    const isoDepthX = depth * 0.5;
    const isoDepthY = depth * 0.25;
    
    ctx.save();
    
    // Define 3D vertices of the jukebox structure (complex 3D form)
    const jukeboxVertices: {x: number, y: number, z: number}[] = [];
    
    // Main body (rectangular cabinet)
    jukeboxVertices.push(
      // Bottom face
      { x: -width/2, y: -depth/2, z: height/2 },          // bottom corners
      { x: width/2, y: -depth/2, z: height/2 },
      { x: width/2, y: depth/2, z: height/2 },
      { x: -width/2, y: depth/2, z: height/2 },
      // Top face
      { x: -width/2, y: -depth/2, z: -height/2 },         // top corners
      { x: width/2, y: -depth/2, z: -height/2 },
      { x: width/2, y: depth/2, z: -height/2 },
      { x: -width/2, y: depth/2, z: -height/2 }
    );
    
    // Speaker grille indentations (front face details)
    const grilleSections = 3;
    for (let i = 0; i < grilleSections; i++) {
      const yOffset = (-height/4) + (i * height/6);
      jukeboxVertices.push(
        { x: -width/3, y: -depth/2 + 2, z: yOffset },     // grille vertices
        { x: width/3, y: -depth/2 + 2, z: yOffset },
        { x: width/3, y: -depth/2 + 2, z: yOffset + height/8 },
        { x: -width/3, y: -depth/2 + 2, z: yOffset + height/8 }
      );
    }
    
    // Control panel (small protruding section)
    const panelHeight = height/6;
    jukeboxVertices.push(
      { x: -width/4, y: -depth/2 - 3, z: height/4 },      // control panel
      { x: width/4, y: -depth/2 - 3, z: height/4 },
      { x: width/4, y: -depth/2 - 3, z: height/4 + panelHeight },
      { x: -width/4, y: -depth/2 - 3, z: height/4 + panelHeight }
    );
    
    // Light direction from top-left (normalized vector)
    const lightDirection = { x: 1, y: 0.5, z: -1.2 };
    
    // Project 3D vertices to shadow
    const shadowPoints = this.projectVertices3DToShadow(jukeboxVertices, lightDirection);
    
    // Draw geometric shadow matching actual jukebox 3D structure
    this.drawGeometricShadow(ctx, shadowPoints, screenX, screenY);
    
    // Draw main jukebox body (front face)
    ctx.fillStyle = '#2C1810'; // Dark brown wood color
    ctx.fillRect(screenX - width/2, screenY - height/2, width, height);
    
    // Draw right side panel (darker)
    const sideColor = this.darkenColor('#2C1810', 0.3);
    ctx.fillStyle = sideColor;
    ctx.beginPath();
    ctx.moveTo(screenX + width/2, screenY - height/2);
    ctx.lineTo(screenX + width/2 + isoDepthX, screenY - height/2 - isoDepthY);
    ctx.lineTo(screenX + width/2 + isoDepthX, screenY + height/2 - isoDepthY);
    ctx.lineTo(screenX + width/2, screenY + height/2);
    ctx.closePath();
    ctx.fill();
    
    // Draw top surface (lighter)
    const topColor = this.lightenColor('#2C1810', 0.2);
    ctx.fillStyle = topColor;
    ctx.beginPath();
    ctx.moveTo(screenX - width/2, screenY - height/2);
    ctx.lineTo(screenX - width/2 + isoDepthX, screenY - height/2 - isoDepthY);
    ctx.lineTo(screenX + width/2 + isoDepthX, screenY - height/2 - isoDepthY);
    ctx.lineTo(screenX + width/2, screenY - height/2);
    ctx.closePath();
    ctx.fill();
    
    // Add jukebox details
    this.addJukeboxDetails(ctx, screenX, screenY, width, height);
    
    ctx.restore();
  }
  
  /**
   * Add details to buildings like windows and doors
   */
  private addBuildingDetails(ctx: CanvasRenderingContext2D, screenX: number, screenY: number, width: number, height: number) {
    // Windows
    ctx.fillStyle = 'rgba(100, 150, 255, 0.6)';
    const windowSize = 8;
    const windowSpacing = 20;
    
    for (let row = 0; row < Math.floor(height / windowSpacing) - 1; row++) {
      for (let col = 0; col < Math.floor(width / windowSpacing) - 1; col++) {
        const winX = screenX - width/2 + 10 + (col * windowSpacing);
        const winY = screenY - height/2 + 15 + (row * windowSpacing);
        ctx.fillRect(winX, winY, windowSize, windowSize);
      }
    }
    
    // Door
    ctx.fillStyle = '#3D2914';
    ctx.fillRect(screenX - 8, screenY + height/2 - 20, 16, 20);
  }
  
  /**
   * Add details to towers
   */
  private addTowerDetails(ctx: CanvasRenderingContext2D, screenX: number, screenY: number, radius: number, height: number) {
    // Horizontal bands
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      const y = screenY - height/2 + (i * height/4);
      ctx.beginPath();
      ctx.moveTo(screenX - radius, y);
      ctx.lineTo(screenX + radius, y);
      ctx.stroke();
    }
    
    // Top antenna
    ctx.strokeStyle = '#C0C0C0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(screenX, screenY - height/2);
    ctx.lineTo(screenX, screenY - height/2 - 20);
    ctx.stroke();
  }
  
  /**
   * Add details to jukebox like glass panel, speakers, and chrome trim
   */
  private addJukeboxDetails(ctx: CanvasRenderingContext2D, screenX: number, screenY: number, width: number, height: number) {
    // Draw glass front panel
    ctx.fillStyle = 'rgba(100, 150, 255, 0.3)'; // Light blue tinted glass
    ctx.fillRect(screenX - width/2 + 8, screenY - height/2 + 8, width - 16, height/2 - 8);
    
    // Draw speaker grille at bottom
    ctx.fillStyle = '#1A1A1A';
    ctx.fillRect(screenX - width/2 + 8, screenY, width - 16, height/2 - 8);
    
    // Draw speaker holes pattern
    ctx.fillStyle = '#333333';
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 3; j++) {
        const holeX = screenX - width/2 + 12 + (i * 10);
        const holeY = screenY + 8 + (j * 8);
        ctx.beginPath();
        ctx.arc(holeX, holeY, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    
    // Draw chrome/metal trim
    ctx.strokeStyle = '#C0C0C0'; // Silver chrome
    ctx.lineWidth = 3;
    ctx.strokeRect(screenX - width/2, screenY - height/2, width, height);
    
    // Draw selection buttons
    ctx.fillStyle = '#FFD700'; // Gold buttons
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 2; j++) {
        const buttonX = screenX - width/3 + (i * width/6);
        const buttonY = screenY - height/4 + (j * 15);
        ctx.beginPath();
        ctx.arc(buttonX, buttonY, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  
  /**
   * Main rendering method - draws all 3D objects (legacy camera-based method)
   */
  drawObject(ctx: CanvasRenderingContext2D, obj: Pseudo3DObject, camera: { x: number; y: number }) {
    const screenX = obj.position.x - camera.x;
    const screenY = obj.position.y - camera.y;
    this.drawObjectAtScreenPos(ctx, obj, screenX, screenY);
  }
  
  /**
   * Draw a 3D object at given screen coordinates
   */
  drawObjectAtScreenPos(ctx: CanvasRenderingContext2D, obj: Pseudo3DObject, screenX: number, screenY: number) {
    // Validate coordinates before drawing
    if (!isFinite(screenX) || !isFinite(screenY) || !isFinite(obj.width) || !isFinite(obj.height)) {
      console.warn('Invalid coordinates or dimensions for 3D object:', obj, screenX, screenY);
      return;
    }
    
    // Draw object based on type
    switch (obj.type) {
      case 'building':
        this.drawBuilding(ctx, obj, screenX, screenY);
        break;
      case 'tower':
        this.drawTower(ctx, obj, screenX, screenY);
        break;
      case 'platform':
        this.drawPlatform(ctx, obj, screenX, screenY);
        break;
      case 'crystal':
        this.drawCrystal(ctx, obj, screenX, screenY);
        break;
      case 'monument':
        this.drawMonument(ctx, obj, screenX, screenY);
        break;
      case 'jukebox':
        this.drawJukebox(ctx, obj, screenX, screenY);
        break;
      case 'house':
        this.drawHouse(ctx, obj, screenX, screenY);
        break;
    }
    
    // Draw object name if it has one
    if (obj.name) {
      ctx.fillStyle = '#00AAFF';
      ctx.font = '12px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(obj.name, screenX, screenY - obj.height/2 - 25);
    }

    // Draw owner name for houses
    if (obj.type === 'house' && obj.metadata?.ownerName) {
      ctx.fillStyle = '#FFD700';
      ctx.font = 'bold 14px "Courier New", monospace';
      ctx.textAlign = 'center';
      // Add background for better readability
      const text = obj.metadata.ownerName;
      const textWidth = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(screenX - textWidth/2 - 4, screenY - obj.height/2 - 42, textWidth + 8, 18);
      ctx.fillStyle = '#FFD700';
      ctx.fillText(text, screenX, screenY - obj.height/2 - 28);
    }
  }
  
  /**
   * Calculate depth sort key based on front-most footprint corner's isometric Y position
   * For proper occlusion, uses iy = (x + y) / 2 of the front-most corner
   */
  private calculateDepthSortKey(position: { x: number; y: number }, footprint: { width: number; depth: number }): number {
    // Calculate all footprint corners
    const corners = [
      { x: position.x - footprint.width/2, y: position.y - footprint.depth/2 }, // front-left
      { x: position.x + footprint.width/2, y: position.y - footprint.depth/2 }, // front-right
      { x: position.x + footprint.width/2, y: position.y + footprint.depth/2 }, // back-right
      { x: position.x - footprint.width/2, y: position.y + footprint.depth/2 }  // back-left
    ];
    
    // Find the front-most corner (highest isometric Y = (x + y) / 2)
    const isometricYValues = corners.map(corner => (corner.x + corner.y) / 2);
    return Math.max(...isometricYValues);
  }


  /**
   * Draw all entities (3D objects + players) with unified depth sorting for proper occlusion
   */
  drawAllEntities(
    ctx: CanvasRenderingContext2D, 
    objects: Pseudo3DObject[], 
    players: Map<string, any>, 
    worldToScreen: (pos: { x: number; y: number }) => { x: number; y: number }, 
    canvasWidth: number, 
    canvasHeight: number,
    playerDrawCallback: (ctx: CanvasRenderingContext2D, player: any, screenX: number, screenY: number) => void,
    currentPlayer: any = null
  ) {
    this.currentPlayerId = currentPlayer?.id || null;
    // Create unified entity list
    const entities: DepthEntity[] = [];
    
    // Add 3D objects as entities
    objects.forEach(obj => {
      entities.push({
        id: `object_${obj.name || obj.type}_${obj.position.x}_${obj.position.y}`,
        kind: 'object',
        position: obj.position,
        footprint: { width: obj.width, depth: obj.depth || obj.width },
        heightPx: obj.height,
        data: obj,
        draw: (ctx, screenX, screenY) => this.drawObjectAtScreenPos(ctx, obj, screenX, screenY)
      });
    });
    
    // Add players as entities  
    players.forEach(player => {
      entities.push({
        id: `player_${player.walletAddress}`,
        kind: 'player',
        position: player.position,
        footprint: { width: 20, depth: 14 }, // Small player footprint anchored at feet
        heightPx: 24, // Player visual height
        data: player,
        draw: (ctx, screenX, screenY) => playerDrawCallback(ctx, player, screenX, screenY)
      });
    });
    
    // Sort entities by depth using front-most footprint corner
    const sortedEntities = entities.sort((a, b) => {
      const depthA = this.calculateDepthSortKey(a.position, a.footprint);
      const depthB = this.calculateDepthSortKey(b.position, b.footprint);
      
      // Primary sort by depth key
      if (depthA !== depthB) {
        return depthA - depthB; // Back to front rendering
      }
      
      // Tie-breaker: use base position sum for stability
      const tieA = a.position.x + a.position.y;
      const tieB = b.position.x + b.position.y;
      if (tieA !== tieB) {
        return tieA - tieB;
      }
      
      // Final tie-breaker: use entity id for deterministic ordering
      return a.id.localeCompare(b.id);
    });
    
    // Render all entities in depth order
    sortedEntities.forEach(entity => {
      const screenPos = worldToScreen(entity.position);
      
      // Enhanced culling - consider entity size and height for better performance
      const buffer = Math.max(entity.footprint.width, entity.footprint.depth, entity.heightPx) + 50;
      if (screenPos.x < -buffer || screenPos.x > canvasWidth + buffer || 
          screenPos.y < -buffer || screenPos.y > canvasHeight + buffer) {
        return;
      }
      
      entity.draw(ctx, screenPos.x, screenPos.y);
    });
  }

  /**
   * Draw multiple 3D objects with enhanced depth sorting for proper occlusion
   */
  drawAllObjects(ctx: CanvasRenderingContext2D, objects: Pseudo3DObject[], worldToScreen: (pos: { x: number; y: number }) => { x: number; y: number }, canvasWidth: number, canvasHeight: number) {
    // Enhanced depth sorting using front-most footprint corner
    const sortedObjects = [...objects].sort((a, b) => {
      const depthA = this.calculateDepthSortKey(a.position, { width: a.width, depth: a.depth || a.width });
      const depthB = this.calculateDepthSortKey(b.position, { width: b.width, depth: b.depth || b.width });
      
      // Primary sort by depth key
      if (depthA !== depthB) {
        return depthA - depthB; // Back to front rendering
      }
      
      // Tie-breaker: use base position sum for stability
      const tieA = a.position.x + a.position.y;
      const tieB = b.position.x + b.position.y;
      if (tieA !== tieB) {
        return tieA - tieB;
      }
      
      // Final tie-breaker: use object type/name for deterministic ordering
      return (a.name || a.type).localeCompare(b.name || b.type);
    });
    
    sortedObjects.forEach(obj => {
      const screenPos = worldToScreen(obj.position);
      
      // Enhanced culling - consider object size and height for better performance
      const buffer = Math.max(obj.width, obj.height, obj.depth || obj.width) + 50;
      if (screenPos.x < -buffer || screenPos.x > canvasWidth + buffer || 
          screenPos.y < -buffer || screenPos.y > canvasHeight + buffer) {
        return;
      }
      
      this.drawObjectAtScreenPos(ctx, obj, screenPos.x, screenPos.y);
    });
  }
  
  /**
   * Utility methods for color manipulation
   */
  private darkenColor(color: string, factor: number): string {
    return this.adjustBrightness(color, -factor);
  }
  
  private lightenColor(color: string, factor: number): string {
    return this.adjustBrightness(color, factor);
  }
  
  private adjustBrightness(color: string, factor: number): string {
    // Simple hex color brightness adjustment
    if (color.startsWith('#')) {
      const hex = color.slice(1);
      const r = parseInt(hex.substr(0, 2), 16);
      const g = parseInt(hex.substr(2, 2), 16);
      const b = parseInt(hex.substr(4, 2), 16);
      
      const adjust = (value: number) => {
        const adjusted = Math.round(value + (255 * factor));
        return Math.max(0, Math.min(255, adjusted));
      };
      
      const newR = adjust(r).toString(16).padStart(2, '0');
      const newG = adjust(g).toString(16).padStart(2, '0');
      const newB = adjust(b).toString(16).padStart(2, '0');
      
      return `#${newR}${newG}${newB}`;
    }
    return color;
  }
}