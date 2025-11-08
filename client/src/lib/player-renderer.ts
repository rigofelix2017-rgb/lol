import type { GamePlayer } from './game';

type Position = { x: number; y: number };
type WorldToScreen = (pos: Position) => { x: number; y: number };

/**
 * PlayerRenderer handles player rendering and visual representation
 * Extracted from GameEngine to follow Single Responsibility Principle  
 */
export class PlayerRenderer {
  private readonly playerSize = 24;

  drawPlayer(ctx: CanvasRenderingContext2D, player: GamePlayer, screenX: number, screenY: number) {
    // Validate coordinates to prevent canvas errors
    if (!Number.isFinite(screenX) || !Number.isFinite(screenY)) {
      console.warn('Invalid screen coordinates for player:', player.displayName, screenX, screenY);
      return;
    }
    
    // Check if this is the Void Monk
    const isVoidMonk = player.walletAddress === '0x0000000000000000000000000000000000000001';
    
    if (isVoidMonk) {
      // Void Monk: Draw as a mystical circle with glow effect
      const radius = this.playerSize / 2;
      
      // Outer glow effect
      const gradient = ctx.createRadialGradient(screenX, screenY, 0, screenX, screenY, radius + 8);
      gradient.addColorStop(0, 'rgba(139, 90, 155, 0.8)'); // Deep purple
      gradient.addColorStop(0.7, 'rgba(139, 90, 155, 0.3)');
      gradient.addColorStop(1, 'rgba(139, 90, 155, 0)');
      
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(screenX, screenY, radius + 8, 0, Math.PI * 2);
      ctx.fill();
      
      // Main body (circle)
      ctx.fillStyle = player.color;
      ctx.beginPath();
      ctx.arc(screenX, screenY, radius, 0, Math.PI * 2);
      ctx.fill();
      
      // Mystical border with pulsing effect
      const time = Date.now() / 1000;
      const pulseAlpha = 0.5 + Math.sin(time * 3) * 0.3; // Pulsing effect
      ctx.strokeStyle = `rgba(200, 150, 255, ${pulseAlpha})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(screenX, screenY, radius, 0, Math.PI * 2);
      ctx.stroke();
      
      // Inner mystical pattern
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(screenX, screenY, radius - 4, 0, Math.PI * 2);
      ctx.stroke();
      
      // Draw mystical name with special color
      ctx.fillStyle = '#C896FF'; // Light purple for mystical effect
      ctx.font = 'bold 10px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(player.displayName, screenX, screenY - 20);
    } else {
      // Regular player: Draw as rectangle with border
      ctx.fillStyle = player.color;
      ctx.fillRect(screenX - 12, screenY - 12, this.playerSize, this.playerSize);
      
      ctx.strokeStyle = '#00FF00';
      ctx.lineWidth = 2;
      ctx.strokeRect(screenX - 12, screenY - 12, this.playerSize, this.playerSize);
      
      // Draw display name
      ctx.fillStyle = '#00FF00';
      ctx.font = '10px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(player.displayName, screenX, screenY - 18);
    }
  }

  drawAllPlayers(ctx: CanvasRenderingContext2D, players: Map<string, GamePlayer>, worldToScreen: WorldToScreen, canvasWidth: number, canvasHeight: number) {
    players.forEach(player => {
      const screenPos = worldToScreen(player.position);
      
      // Don't draw if off-screen (with small buffer)
      if (screenPos.x < -30 || screenPos.x > canvasWidth + 30 || 
          screenPos.y < -30 || screenPos.y > canvasHeight + 30) {
        return;
      }
      
      this.drawPlayer(ctx, player, screenPos.x, screenPos.y);
    });
  }

  // Method to detect which player is at a given screen position (for click detection)
  getPlayerAtScreenPosition(players: Map<string, GamePlayer>, screenX: number, screenY: number, worldToScreen: WorldToScreen): GamePlayer | null {
    const playersArray = Array.from(players.values());
    for (const player of playersArray) {
      // Convert world position to screen position
      const screenPos = worldToScreen(player.position);
      
      // Check if click is within player bounds
      if (screenX >= screenPos.x - this.playerSize/2 &&
          screenX <= screenPos.x + this.playerSize/2 &&
          screenY >= screenPos.y - this.playerSize/2 &&
          screenY <= screenPos.y + this.playerSize/2) {
        return player;
      }
    }
    
    return null;
  }
}