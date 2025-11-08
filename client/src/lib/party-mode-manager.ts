import type { Position, GamePlayer } from './game';

/**
 * PartyModeManager handles party mode logic, zones, and visual effects
 * Extracted from GameEngine to follow Single Responsibility Principle
 */
export class PartyModeManager {
  private partyModeActive: boolean = false;
  private partyModeStartTime: number = 0;
  private partyCooldownEndTime: number = 0;
  private readonly partyDuration: number = 5000; // 5 seconds
  
  // Party zone configuration
  private readonly partyZoneX = 1500;
  private readonly partyZoneY = 500;
  private readonly partyZoneWidth = 120;
  private readonly partyZoneHeight = 120;

  checkPartyZoneCollision(position: Position): boolean {
    return position.x >= this.partyZoneX - this.partyZoneWidth/2 &&
           position.x <= this.partyZoneX + this.partyZoneWidth/2 &&
           position.y >= this.partyZoneY - this.partyZoneHeight/2 &&
           position.y <= this.partyZoneY + this.partyZoneHeight/2;
  }

  updatePartyModeState(isActive: boolean, endTime: number, cooldownEndTime: number) {
    this.partyModeActive = isActive;
    if (isActive) {
      this.partyModeStartTime = Date.now(); // Use client time when party starts
    } else {
      this.partyModeStartTime = 0;
    }
    this.partyCooldownEndTime = cooldownEndTime;
  }

  isPartyModeActive(): boolean {
    return this.partyModeActive;
  }

  getPartyModeStartTime(): number {
    return this.partyModeStartTime;
  }

  getPartyDuration(): number {
    return this.partyDuration;
  }

  drawPartyZone(
    ctx: CanvasRenderingContext2D, 
    worldToScreen: (pos: { x: number; y: number }) => { x: number; y: number },
    canvasWidth: number, 
    canvasHeight: number, 
    currentPlayer: GamePlayer | null
  ) {
    // Convert world coordinates to isometric screen coordinates
    const screenPos = worldToScreen({ x: this.partyZoneX, y: this.partyZoneY });
    const screenX = screenPos.x;
    const screenY = screenPos.y;
    
    // Only draw if visible on screen (with generous buffer for zone size)
    if (screenX > -this.partyZoneWidth && screenX < canvasWidth + this.partyZoneWidth &&
        screenY > -this.partyZoneHeight && screenY < canvasHeight + this.partyZoneHeight) {
      
      const now = Date.now();
      const playerInZone = currentPlayer && this.checkPartyZoneCollision(currentPlayer.position);
      
      // Determine zone state
      const isOnCooldown = now < this.partyCooldownEndTime;
      const isReady = !isOnCooldown && !this.partyModeActive;
      
      // Draw zone background
      if (this.partyModeActive) {
        // Party is active - rainbow pulsing effect
        const pulse = Math.sin(now / 100) * 0.3 + 0.7;
        ctx.fillStyle = `rgba(255, 0, 255, ${pulse})`;
      } else if (isReady) {
        // Ready to party - green pulsing
        const pulse = Math.sin(now / 500) * 0.3 + 0.7;
        ctx.fillStyle = `rgba(0, 255, 0, ${pulse * 0.3})`;
      } else {
        // On cooldown - dim red
        ctx.fillStyle = 'rgba(255, 0, 0, 0.2)';
      }
      
      ctx.fillRect(screenX - this.partyZoneWidth/2, screenY - this.partyZoneHeight/2, this.partyZoneWidth, this.partyZoneHeight);
      
      // Draw zone border
      if (playerInZone && isReady) {
        ctx.strokeStyle = '#FFFF00'; // Yellow when player is inside and ready
        ctx.lineWidth = 4;
      } else if (isReady) {
        ctx.strokeStyle = '#00FF00'; // Green when ready
        ctx.lineWidth = 3;
      } else {
        ctx.strokeStyle = '#FF0000'; // Red when on cooldown
        ctx.lineWidth = 2;
      }
      
      ctx.strokeRect(screenX - this.partyZoneWidth/2, screenY - this.partyZoneHeight/2, this.partyZoneWidth, this.partyZoneHeight);
      
      // Draw text based on state
      ctx.fillStyle = playerInZone && isReady ? '#FFFF00' : isReady ? '#00FF00' : '#FF0000';
      ctx.font = '12px "Courier New", monospace';
      ctx.textAlign = 'center';
      
      if (this.partyModeActive) {
        const timeSinceStart = now - this.partyModeStartTime;
        const timeLeft = Math.max(0, Math.ceil((this.partyDuration - timeSinceStart) / 1000));
        ctx.fillText('PARTY!', screenX, screenY - 10);
        ctx.font = '10px "Courier New", monospace';
        ctx.fillText(`${timeLeft}s`, screenX, screenY + 5);
      } else if (isReady) {
        if (playerInZone) {
          ctx.fillText('PRESS P', screenX, screenY - 5);
          ctx.fillText('TO PARTY!', screenX, screenY + 8);
        } else {
          ctx.fillText('PARTY', screenX, screenY - 5);
          ctx.fillText('ZONE', screenX, screenY + 8);
        }
      } else {
        const cooldownLeft = Math.max(0, Math.ceil((this.partyCooldownEndTime - now) / 1000));
        const minutes = Math.floor(cooldownLeft / 60);
        const seconds = cooldownLeft % 60;
        ctx.fillText('COOLDOWN', screenX, screenY - 5);
        ctx.font = '10px "Courier New", monospace';
        ctx.fillText(`${minutes}:${seconds.toString().padStart(2, '0')}`, screenX, screenY + 8);
      }
    }
  }

  // Auto-stop party mode after duration (client-side failsafe)
  checkAutoStopPartyMode(): boolean {
    if (this.partyModeActive) {
      const now = Date.now();
      const timeSinceStart = now - this.partyModeStartTime;
      if (timeSinceStart >= this.partyDuration) {
        this.partyModeActive = false;
        return true; // Indicates party was auto-stopped
      }
    }
    return false;
  }
}