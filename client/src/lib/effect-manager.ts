import type { Position, RingBlast, TipAnimation, GoldenAscendancy, GamePlayer, CollaborativeRing, CrystalGlow } from './game';
import type { Pseudo3DObject } from './object-3d-renderer';

type WorldToScreen = (pos: Position) => { x: number; y: number };

/**
 * EffectManager handles visual effects like ring blasts, tip animations, and golden ascendancy
 * Extracted from GameEngine to follow Single Responsibility Principle
 */
export class EffectManager {
  private activeRingBlasts: RingBlast[] = [];
  private tipAnimations: TipAnimation[] = [];
  private goldenAscendancies: GoldenAscendancy[] = [];
  private activeCollaborativeRings: CollaborativeRing[] = [];
  private recentRingBlasts: RingBlast[] = []; // Track recent rings for collaboration detection
  private activeCrystalGlows: CrystalGlow[] = []; // Track crystal glow effects
  private onMonkAscension?: () => void; // Callback for sound
  private onRingBlast?: (collaboratorCount?: number) => void; // Callback for ring blast sound with collaboration info
  private onCollaborativeRing?: () => void; // Callback for collaborative ring sound
  private onTipSound?: (amount: number) => void; // Phase 2: Callback for tip sound
  private onCrystalResonance?: () => void; // Callback for crystal resonance sound
  
  // Set callback for monk ascension events
  setMonkAscensionCallback(callback: () => void) {
    this.onMonkAscension = callback;
  }

  // Set callback for ring blast events
  setRingBlastCallback(callback: (collaboratorCount?: number) => void) {
    this.onRingBlast = callback;
  }

  // Set callback for collaborative ring events
  setCollaborativeRingCallback(callback: () => void) {
    this.onCollaborativeRing = callback;
  }

  // Phase 2: Set callback for tip sound events
  setTipSoundCallback(callback: (amount: number) => void) {
    this.onTipSound = callback;
  }

  // Set callback for crystal resonance events
  setCrystalResonanceCallback(callback: () => void) {
    this.onCrystalResonance = callback;
  }

  // Ring blast methods
  triggerRingBlast(position: Position, walletAddress?: string, crystals?: Pseudo3DObject[], players?: Map<string, GamePlayer>) {
    const now = Date.now();
    const ringBlast: RingBlast = {
      id: `ring_${now}_${Math.random()}`,
      position: { x: position.x, y: position.y },
      startTime: now,
      duration: 1500, // 1.5 seconds
      maxRadius: 120,
      color: '#00AAFF',
      walletAddress
    };
    
    this.activeRingBlasts.push(ringBlast);
    this.recentRingBlasts.push(ringBlast);
    this.onRingBlast?.(1); // Play sound for single player initially
    
    // Check for collaboration if this is from a player
    if (walletAddress) {
      this.checkForCollaboration(ringBlast);
    }
    
    // Check for crystal collision if crystals are provided
    if (crystals) {
      this.checkCrystalCollision(ringBlast, crystals);
    }
    
    // Check for monk collision if players are provided
    if (players) {
      this.checkMonkCollision(position, players);
    }
    
    // Clean up old recent ring blasts (only keep last 3 seconds)
    this.recentRingBlasts = this.recentRingBlasts.filter(ring => 
      now - ring.startTime < 3000
    );
  }

  // Method to handle ring blasts from other players (via network)
  handleNetworkRingBlast(position: Position, players: Map<string, GamePlayer>, walletAddress?: string, crystals?: Pseudo3DObject[]) {
    this.triggerRingBlast(position, walletAddress, crystals, players);
  }
  
  // Check for collaboration between recent ring blasts
  private checkForCollaboration(newRingBlast: RingBlast) {
    const COLLABORATION_TIME_WINDOW = 2000; // 2 seconds
    const COLLABORATION_DISTANCE = 200; // 200 pixels
    const now = Date.now();
    
    // Find other recent ring blasts within time window
    const candidateRings = this.recentRingBlasts.filter(ring => 
      ring.id !== newRingBlast.id &&
      ring.walletAddress && ring.walletAddress !== newRingBlast.walletAddress &&
      (now - ring.startTime) < COLLABORATION_TIME_WINDOW
    );
    
    // Check distance between ring blasts
    const collaboratingRings = candidateRings.filter(ring => {
      const distance = Math.sqrt(
        Math.pow(ring.position.x - newRingBlast.position.x, 2) +
        Math.pow(ring.position.y - newRingBlast.position.y, 2)
      );
      return distance <= COLLABORATION_DISTANCE;
    });
    
    // If we found collaborating rings, create a mega-ring
    if (collaboratingRings.length > 0) {
      this.triggerCollaborativeRing(newRingBlast, collaboratingRings);
    }
  }
  
  // Create a collaborative mega-ring effect
  private triggerCollaborativeRing(originRing: RingBlast, collaboratingRings: RingBlast[]) {
    const allRings = [originRing, ...collaboratingRings];
    const collaboratorCount = allRings.length;
    
    // Calculate center position (average of all ring positions)
    const centerX = allRings.reduce((sum, ring) => sum + ring.position.x, 0) / allRings.length;
    const centerY = allRings.reduce((sum, ring) => sum + ring.position.y, 0) / allRings.length;
    
    const collaborativeRing: CollaborativeRing = {
      id: `collab_${Date.now()}_${Math.random()}`,
      centerPosition: { x: centerX, y: centerY },
      startTime: Date.now(),
      duration: 3000, // 3 seconds for mega-ring
      maxRadius: 200 + (collaboratorCount * 50), // Bigger ring for more collaborators
      collaborators: allRings.map(ring => ring.walletAddress!),
      sourceRings: allRings
    };
    
    this.activeCollaborativeRings.push(collaborativeRing);
    this.onCollaborativeRing?.(); // Play special sound
    this.onRingBlast?.(collaboratorCount); // Also trigger enhanced ring blast with collaboration count
    
    // Mark the individual rings as part of collaboration to avoid duplicate effects
    allRings.forEach(ring => {
      ring.isCollaborative = true;
      ring.collaboratorCount = collaboratorCount;
    });
  }

  // Check if ring blast hits the void monk
  private checkMonkCollision(ringPosition: Position, players: Map<string, GamePlayer>) {
    const VOID_MONK_ADDRESS = '0x0000000000000000000000000000000000000001';
    const monk = players.get(VOID_MONK_ADDRESS);
    
    if (!monk) return;
    
    // Calculate distance between ring blast and monk
    const distance = Math.sqrt(
      Math.pow(ringPosition.x - monk.position.x, 2) + 
      Math.pow(ringPosition.y - monk.position.y, 2)
    );
    
    // Check if ring blast radius will overlap with monk (ring blast max radius is 120)
    if (distance <= 120 + 24) { // 120 ring radius + 24 player size
      this.triggerGoldenAscendancy(monk.position, monk.walletAddress);
      this.onMonkAscension?.(); // Play sound
    }
  }
  
  // Trigger golden phoenix mandala animation
  private triggerGoldenAscendancy(position: Position, monkWalletAddress: string) {
    const goldenAscendancy: GoldenAscendancy = {
      id: `ascension_${Date.now()}_${Math.random()}`,
      position: { x: position.x, y: position.y },
      startTime: Date.now(),
      duration: 4000, // 4 seconds
      monkWalletAddress
    };
    
    this.goldenAscendancies.push(goldenAscendancy);
  }

  // Check if ring blast hits any crystals
  private checkCrystalCollision(ringBlast: RingBlast, crystals: Pseudo3DObject[]) {
    const CRYSTAL_DETECTION_DISTANCE = 150; // Distance to trigger crystal glow
    
    crystals.forEach(crystal => {
      // Only check crystal-type objects
      if (crystal.type !== 'crystal') return;
      
      // Calculate distance between ring blast and crystal
      const distance = Math.sqrt(
        Math.pow(ringBlast.position.x - crystal.position.x, 2) + 
        Math.pow(ringBlast.position.y - crystal.position.y, 2)
      );
      
      // Check if ring blast is near the crystal
      if (distance <= CRYSTAL_DETECTION_DISTANCE) {
        this.triggerCrystalGlow(crystal.id);
        this.onCrystalResonance?.(); // Play crystal resonance sound
      }
    });
  }

  // Trigger crystal glow effect
  private triggerCrystalGlow(crystalId: string) {
    const now = Date.now();
    
    // Check if this crystal is already glowing
    const existingGlow = this.activeCrystalGlows.find(glow => glow.crystalId === crystalId);
    if (existingGlow) {
      // Refresh the glow by updating start time and increasing intensity
      existingGlow.startTime = now;
      existingGlow.intensity = Math.min(1.5, existingGlow.intensity + 0.3); // Max intensity of 1.5
      return;
    }
    
    const crystalGlow: CrystalGlow = {
      id: `glow_${now}_${Math.random()}`,
      crystalId,
      startTime: now,
      duration: 2000, // 2 seconds
      intensity: 1.0
    };
    
    this.activeCrystalGlows.push(crystalGlow);
  }

  // Get active crystal glows for rendering
  getActiveCrystalGlows(): CrystalGlow[] {
    const now = Date.now();
    
    // Remove expired glows
    this.activeCrystalGlows = this.activeCrystalGlows.filter(glow => 
      (now - glow.startTime) < glow.duration
    );
    
    return this.activeCrystalGlows;
  }

  updateAndDrawRingBlasts(ctx: CanvasRenderingContext2D, worldToScreen: WorldToScreen, canvasWidth: number, canvasHeight: number) {
    const now = Date.now();
    
    // Remove finished ring blasts
    this.activeRingBlasts = this.activeRingBlasts.filter(ring => {
      return (now - ring.startTime) < ring.duration;
    });
    
    // Draw active ring blasts (skip collaborative ones to avoid overlapping with mega-rings)
    this.activeRingBlasts.forEach(ring => {
      // Don't draw individual rings that are part of a collaboration
      if (ring.isCollaborative) return;
      
      const elapsed = now - ring.startTime;
      const progress = elapsed / ring.duration; // 0 to 1
      
      // Calculate current radius (expand over time)
      const radius = ring.maxRadius * progress;
      
      // Calculate alpha (fade out over time)
      const alpha = 1.0 - progress;
      
      // Convert to screen coordinates using isometric projection
      const screenPos = worldToScreen(ring.position);
      
      // Validate coordinates to prevent canvas errors
      if (!Number.isFinite(screenPos.x) || !Number.isFinite(screenPos.y)) {
        return;
      }
      
      // Only draw if visible on screen
      if (screenPos.x > -radius && screenPos.x < canvasWidth + radius &&
          screenPos.y > -radius && screenPos.y < canvasHeight + radius) {
        
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(screenPos.x, screenPos.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    });
    
    // Draw collaborative mega-rings
    this.updateAndDrawCollaborativeRings(ctx, worldToScreen, canvasWidth, canvasHeight);
  }

  // Update and draw collaborative mega-rings
  updateAndDrawCollaborativeRings(ctx: CanvasRenderingContext2D, worldToScreen: WorldToScreen, canvasWidth: number, canvasHeight: number) {
    const now = Date.now();
    
    // Remove finished collaborative rings
    this.activeCollaborativeRings = this.activeCollaborativeRings.filter(ring => {
      return (now - ring.startTime) < ring.duration;
    });
    
    // Draw active collaborative rings
    this.activeCollaborativeRings.forEach(ring => {
      const elapsed = now - ring.startTime;
      const progress = elapsed / ring.duration; // 0 to 1
      
      // Convert to screen coordinates using isometric projection
      const screenPos = worldToScreen(ring.centerPosition);
      
      // Validate coordinates to prevent canvas errors
      if (!Number.isFinite(screenPos.x) || !Number.isFinite(screenPos.y)) {
        return;
      }
      
      this.drawCollaborativeMegaRing(ctx, screenPos.x, screenPos.y, progress, ring, worldToScreen);
    });
  }
  
  // Draw the spectacular collaborative mega-ring effect
  private drawCollaborativeMegaRing(ctx: CanvasRenderingContext2D, screenX: number, screenY: number, progress: number, ring: CollaborativeRing, worldToScreen: WorldToScreen) {
    const now = Date.now();
    const collaboratorCount = ring.collaborators.length;
    
    ctx.save();
    
    // Phase 1: Multiple expanding rings with different colors
    const numRings = Math.min(5, collaboratorCount + 2);
    for (let i = 0; i < numRings; i++) {
      const ringProgress = Math.max(0, progress - (i * 0.1)); // Stagger the rings
      if (ringProgress <= 0) continue;
      
      const radius = (ring.maxRadius + (i * 30)) * ringProgress;
      const alpha = (1.0 - ringProgress) * (1.0 - (i * 0.2));
      
      // Cycle through vibrant collaboration colors
      const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD'];
      const color = colors[i % colors.length];
      
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = 6 + (collaboratorCount * 2);
      ctx.beginPath();
      ctx.arc(screenX, screenY, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    
    // Phase 2: Energy waves between collaboration points
    if (progress < 0.8) {
      const waveAlpha = Math.sin(progress * Math.PI) * 0.7;
      ctx.globalAlpha = waveAlpha;
      ctx.strokeStyle = '#FFD700';
      ctx.lineWidth = 3;
      
      // Draw energy connections between original ring blast positions
      for (let i = 0; i < ring.sourceRings.length; i++) {
        for (let j = i + 1; j < ring.sourceRings.length; j++) {
          const ring1 = ring.sourceRings[i];
          const ring2 = ring.sourceRings[j];
          
          const pos1 = worldToScreen(ring1.position);
          const pos2 = worldToScreen(ring2.position);
          
          // Validate coordinates to prevent canvas errors
          if (!Number.isFinite(pos1.x) || !Number.isFinite(pos1.y) ||
              !Number.isFinite(pos2.x) || !Number.isFinite(pos2.y)) {
            continue;
          }
          
          const x1 = pos1.x;
          const y1 = pos1.y;
          const x2 = pos2.x;
          const y2 = pos2.y;
          
          // Animated lightning-style connection
          const midX = (x1 + x2) / 2 + Math.sin(now / 200 + i + j) * 20;
          const midY = (y1 + y2) / 2 + Math.cos(now / 200 + i + j) * 20;
          
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.quadraticCurveTo(midX, midY, x2, y2);
          ctx.stroke();
        }
      }
    }
    
    // Phase 3: Central burst effect
    if (progress > 0.3) {
      const burstProgress = (progress - 0.3) / 0.7;
      const burstRadius = 50 + (burstProgress * 80);
      const burstAlpha = Math.sin(burstProgress * Math.PI) * 0.9;
      
      // Create radial gradient for burst
      const gradient = ctx.createRadialGradient(screenX, screenY, 0, screenX, screenY, burstRadius);
      gradient.addColorStop(0, `rgba(255, 255, 255, ${burstAlpha})`);
      gradient.addColorStop(0.3, `rgba(255, 215, 0, ${burstAlpha * 0.8})`);
      gradient.addColorStop(0.6, `rgba(255, 100, 100, ${burstAlpha * 0.4})`);
      gradient.addColorStop(1, `rgba(255, 100, 100, 0)`);
      
      ctx.globalAlpha = burstAlpha;
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(screenX, screenY, burstRadius, 0, Math.PI * 2);
      ctx.fill();
    }
    
    // Phase 4: Floating collaboration indicator
    if (progress > 0.1 && progress < 0.9) {
      const textAlpha = Math.sin((progress - 0.1) / 0.8 * Math.PI) * 0.9;
      const floatOffset = Math.sin(now / 1000) * 5;
      
      ctx.globalAlpha = textAlpha;
      ctx.fillStyle = '#FFD700';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      
      const text = `⚡ ${collaboratorCount} PLAYER COLLABORATION! ⚡`;
      const textY = screenY - 100 + floatOffset;
      
      ctx.strokeText(text, screenX, textY);
      ctx.fillText(text, screenX, textY);
    }
    
    ctx.restore();
  }

  // Tip animation methods
  triggerTipAnimation(fromPlayer: string, toPlayer: string, amount: string, position: Position) {
    const tipAnimation: TipAnimation = {
      id: `tip-${Date.now()}-${Math.random()}`,
      position: { ...position },
      amount,
      startTime: Date.now(),
      duration: 3000, // 3 seconds
      fromPlayer,
      toPlayer
    };
    
    this.tipAnimations.push(tipAnimation);
    
    // Phase 2: Trigger tip sound callback if set
    if (this.onTipSound) {
      const tipAmount = parseFloat(amount) || 1;
      this.onTipSound(tipAmount);
    }
  }

  updateAndDrawTipAnimations(ctx: CanvasRenderingContext2D, worldToScreen: WorldToScreen) {
    const currentTime = Date.now();
    
    // Remove expired animations
    this.tipAnimations = this.tipAnimations.filter(tip => 
      currentTime - tip.startTime < tip.duration
    );
    
    // Render active tip animations
    this.tipAnimations.forEach(tip => {
      const elapsed = currentTime - tip.startTime;
      const progress = elapsed / tip.duration;
      
      // Calculate floating position (moves up and fades out)
      // Create a floating effect by offsetting the y-coordinate
      const floatingPosition = {
        x: tip.position.x,
        y: tip.position.y - (progress * 50) // Float up 50 pixels
      };
      const screenPos = worldToScreen(floatingPosition);
      
      // Validate coordinates to prevent canvas errors
      if (!Number.isFinite(screenPos.x) || !Number.isFinite(screenPos.y)) {
        return;
      }
      
      // Fade out effect
      const alpha = Math.max(0, 1 - progress);
      
      // Draw tip animation
      ctx.save();
      ctx.globalAlpha = alpha;
      
      // Background bubble
      ctx.fillStyle = '#0F5A0F';
      ctx.strokeStyle = '#00FF00';
      ctx.lineWidth = 2;
      
      const text = `💰 ${tip.amount} ETH`;
      ctx.font = '14px monospace';
      const textWidth = ctx.measureText(text).width;
      const bubbleWidth = textWidth + 16;
      const bubbleHeight = 28;
      
      // Draw bubble
      ctx.fillRect(screenPos.x - bubbleWidth/2, screenPos.y - bubbleHeight/2, bubbleWidth, bubbleHeight);
      ctx.strokeRect(screenPos.x - bubbleWidth/2, screenPos.y - bubbleHeight/2, bubbleWidth, bubbleHeight);
      
      // Draw text
      ctx.fillStyle = '#00FF00';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, screenPos.x, screenPos.y);
      
      ctx.restore();
    });
  }

  // Update and draw golden ascendancy animations
  updateAndDrawGoldenAscendancies(ctx: CanvasRenderingContext2D, worldToScreen: WorldToScreen) {
    const now = Date.now();
    
    // Remove finished ascendancies
    this.goldenAscendancies = this.goldenAscendancies.filter(ascendancy => {
      return (now - ascendancy.startTime) < ascendancy.duration;
    });
    
    // Draw active golden ascendancies
    this.goldenAscendancies.forEach(ascendancy => {
      const elapsed = now - ascendancy.startTime;
      const progress = elapsed / ascendancy.duration; // 0 to 1
      
      // Convert to screen coordinates using isometric projection
      const screenPos = worldToScreen(ascendancy.position);
      
      // Validate coordinates to prevent canvas errors
      if (!Number.isFinite(screenPos.x) || !Number.isFinite(screenPos.y)) {
        return;
      }
      
      this.drawGoldenPhoenixMandala(ctx, screenPos.x, screenPos.y, progress);
    });
  }
  
  // Draw the golden phoenix mandala effect
  private drawGoldenPhoenixMandala(ctx: CanvasRenderingContext2D, screenX: number, screenY: number, progress: number) {
    const time = Date.now() / 1000;
    
    ctx.save();
    
    // Phase 1: Rising effect (first 25% of animation)
    if (progress < 0.25) {
      const riseProgress = progress / 0.25;
      const liftHeight = riseProgress * 30; // Lift monk up 30 pixels
      screenY -= liftHeight;
    } else {
      screenY -= 30; // Keep lifted during main animation
    }
    
    // Phase 2: Main mandala and phoenix effect (25% - 75%)
    if (progress >= 0.25 && progress <= 0.75) {
      const mainProgress = (progress - 0.25) / 0.5;
      
      // Sacred Mandala - rotating golden geometry
      const mandalaRadius = 80 + mainProgress * 40; // Expand from 80 to 120
      const mandalaAlpha = Math.sin(mainProgress * Math.PI); // Fade in and out
      
      ctx.globalAlpha = mandalaAlpha * 0.8;
      ctx.strokeStyle = '#FFD700'; // Golden color
      ctx.lineWidth = 3;
      
      // Draw rotating mandala pattern
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI / 4) + (time * 2); // Rotate over time
        const x1 = screenX + Math.cos(angle) * mandalaRadius;
        const y1 = screenY + Math.sin(angle) * mandalaRadius;
        const x2 = screenX + Math.cos(angle + Math.PI) * (mandalaRadius * 0.3);
        const y2 = screenY + Math.sin(angle + Math.PI) * (mandalaRadius * 0.3);
        
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        
        // Draw sacred geometry circles at points
        ctx.beginPath();
        ctx.arc(x1, y1, 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      
      // Inner mandala rings
      for (let ring = 1; ring <= 3; ring++) {
        ctx.globalAlpha = mandalaAlpha * (0.6 / ring);
        ctx.beginPath();
        ctx.arc(screenX, screenY, (mandalaRadius * ring) / 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    
    // Phase 3: Phoenix flames and energy wings
    if (progress >= 0.1 && progress <= 0.8) {
      const flameProgress = Math.max(0, Math.min(1, (progress - 0.1) / 0.7));
      
      // Golden flames around monk
      const flameAlpha = Math.sin(flameProgress * Math.PI) * 0.9;
      const flameSize = 60 + flameProgress * 40;
      
      // Create flame gradient
      const flameGradient = ctx.createRadialGradient(
        screenX, screenY, 0,
        screenX, screenY, flameSize
      );
      flameGradient.addColorStop(0, `rgba(255, 215, 0, ${flameAlpha})`);
      flameGradient.addColorStop(0.5, `rgba(255, 140, 0, ${flameAlpha * 0.7})`);
      flameGradient.addColorStop(1, `rgba(255, 69, 0, 0)`);
      
      ctx.globalAlpha = flameAlpha;
      ctx.fillStyle = flameGradient;
      ctx.beginPath();
      ctx.arc(screenX, screenY, flameSize, 0, Math.PI * 2);
      ctx.fill();
      
      // Phoenix wing-like energy patterns
      const wingSpread = flameProgress * 100;
      ctx.strokeStyle = '#FFD700';
      ctx.lineWidth = 4;
      ctx.globalAlpha = flameAlpha * 0.8;
      
      // Left wing
      ctx.beginPath();
      ctx.moveTo(screenX - 20, screenY);
      ctx.quadraticCurveTo(
        screenX - wingSpread, screenY - wingSpread * 0.5,
        screenX - wingSpread * 0.8, screenY - wingSpread * 0.8
      );
      ctx.stroke();
      
      // Right wing
      ctx.beginPath();
      ctx.moveTo(screenX + 20, screenY);
      ctx.quadraticCurveTo(
        screenX + wingSpread, screenY - wingSpread * 0.5,
        screenX + wingSpread * 0.8, screenY - wingSpread * 0.8
      );
      ctx.stroke();
    }
    
    // Phase 4: Energy beam upward (50% - 90%)
    if (progress >= 0.5 && progress <= 0.9) {
      const beamProgress = (progress - 0.5) / 0.4;
      const beamHeight = beamProgress * 200; // Beam shoots up 200 pixels
      const beamAlpha = Math.sin(beamProgress * Math.PI) * 0.9;
      
      // Create upward energy beam
      const beamGradient = ctx.createLinearGradient(
        screenX, screenY, screenX, screenY - beamHeight
      );
      beamGradient.addColorStop(0, `rgba(255, 215, 0, ${beamAlpha})`);
      beamGradient.addColorStop(0.5, `rgba(255, 215, 0, ${beamAlpha * 0.5})`);
      beamGradient.addColorStop(1, `rgba(255, 215, 0, 0)`);
      
      ctx.globalAlpha = beamAlpha;
      ctx.fillStyle = beamGradient;
      ctx.fillRect(screenX - 15, screenY - beamHeight, 30, beamHeight);
      
      // Particles rising in the beam
      for (let i = 0; i < 10; i++) {
        const particleY = screenY - (beamProgress * 200 * (i / 10));
        const particleX = screenX + (Math.sin(time * 3 + i) * 10);
        
        ctx.fillStyle = '#FFD700';
        ctx.beginPath();
        ctx.arc(particleX, particleY, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    
    // Phase 5: Fade out and settle (90% - 100%)
    if (progress > 0.9) {
      const fadeProgress = (progress - 0.9) / 0.1;
      screenY += fadeProgress * 30; // Lower monk back down
    }
    
    ctx.restore();
  }
  
  // Cleanup method
  destroy() {
    this.activeRingBlasts = [];
    this.tipAnimations = [];
    this.goldenAscendancies = [];
    this.activeCollaborativeRings = [];
    this.recentRingBlasts = [];
    this.activeCrystalGlows = [];
  }
}