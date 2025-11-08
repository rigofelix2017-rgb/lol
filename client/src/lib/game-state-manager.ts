import type { GamePlayer, GameState } from './game';

/**
 * GameStateManager handles game state management and updates
 * Extracted from GameEngine to follow Single Responsibility Principle
 */
export class GameStateManager {
  private gameState: GameState;

  constructor() {
    this.gameState = {
      players: new Map(),
      currentPlayer: null,
      chatMessages: []
    };
  }

  getGameState(): GameState {
    return this.gameState;
  }

  getCurrentPlayer(): GamePlayer | null {
    return this.gameState.currentPlayer;
  }

  getPlayers(): Map<string, GamePlayer> {
    return this.gameState.players;
  }

  updatePlayers(players: GamePlayer[], currentPlayer: GamePlayer | null) {
    this.gameState.players.clear();
    players.forEach(player => {
      this.gameState.players.set(player.id, player);
    });
    this.gameState.currentPlayer = currentPlayer;
  }

  addPlayer(player: GamePlayer) {
    this.gameState.players.set(player.id, player);
  }

  removePlayer(playerId: string) {
    this.gameState.players.delete(playerId);
  }

  updatePlayerPosition(playerId: string, position: { x: number; y: number }) {
    const player = this.gameState.players.get(playerId);
    if (player) {
      player.position = position;
    }
  }

  // Method to get player at a specific position (for click detection)
  getPlayerAtPosition(worldX: number, worldY: number, tolerance: number = 12): GamePlayer | null {
    const players = Array.from(this.gameState.players.values());
    for (const player of players) {
      const distance = Math.sqrt(
        Math.pow(player.position.x - worldX, 2) + 
        Math.pow(player.position.y - worldY, 2)
      );
      if (distance <= tolerance) {
        return player;
      }
    }
    return null;
  }
}