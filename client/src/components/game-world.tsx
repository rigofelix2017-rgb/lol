import { useEffect, useRef, useState, forwardRef, useImperativeHandle, memo } from 'react';
import { BabylonGameEngine } from '@/lib/babylon-game-engine';
import { GamePlayer } from '@/lib/game';
import { BuildingModal } from '@/components/building-modal';
import { Pseudo3DObject } from '@/lib/object-3d-renderer';
import { SettingsModal, GameSettings } from '@/components/settings-modal';

interface GameWorldProps {
  players: GamePlayer[];
  currentPlayer: GamePlayer | null;
  onMove: (position: { x: number; y: number }) => void;
  onRingBlast?: (position: { x: number; y: number }) => void;
  onNetworkRingBlast?: (position: { x: number; y: number }) => void;
  onPlayerTip?: (player: GamePlayer) => void;
}

// Load settings from localStorage with defaults
const loadSettings = (): GameSettings => {
  try {
    const saved = localStorage.getItem('gameSettings');
    if (saved) {
      return { ...getDefaultSettings(), ...JSON.parse(saved) };
    }
  } catch (e) {
    console.error('Failed to load settings:', e);
  }
  return getDefaultSettings();
};

const getDefaultSettings = (): GameSettings => ({
  mouseSensitivity: 1.0,
  fov: 70,
  masterVolume: 0.8,
  sfxVolume: 1.0,
  musicVolume: 0.7,
  showFPS: false,
  qualityLevel: 'high',
});

export const GameWorld = memo(forwardRef<any, GameWorldProps>(function GameWorld({ players, currentPlayer, onMove, onRingBlast, onPlayerTip }, ref) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameEngineRef = useRef<BabylonGameEngine | null>(null);
  const [showInstructions, setShowInstructions] = useState(true);
  const keysPressed = useRef<Set<string>>(new Set());
  const localPosition = useRef({ x: 0, y: 0 });
  const animationFrameRef = useRef<number | null>(null);
  const playersRef = useRef(players);
  const currentPlayerRef = useRef(currentPlayer);
  const lastRingBlastRef = useRef<number>(0);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; player: GamePlayer } | null>(null);
  const [selectedBuilding, setSelectedBuilding] = useState<Pseudo3DObject | null>(null);
  const jukeboxModalListenerRef = useRef<((visible: boolean) => void) | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<GameSettings>(loadSettings);
  
  // Keep refs updated
  playersRef.current = players;
  currentPlayerRef.current = currentPlayer;

  // Save settings to localStorage when changed
  useEffect(() => {
    try {
      localStorage.setItem('gameSettings', JSON.stringify(settings));
    } catch (e) {
      console.error('Failed to save settings:', e);
    }
  }, [settings]);

  // Apply settings to game engine
  useEffect(() => {
    if (gameEngineRef.current) {
      gameEngineRef.current.setMouseSensitivity(settings.mouseSensitivity);
      gameEngineRef.current.setFOV(settings.fov);
      gameEngineRef.current.setMasterVolume(settings.masterVolume);
      gameEngineRef.current.setSFXVolume(settings.sfxVolume);
    }
  }, [settings]);

  // Initialize BabylonGameEngine ONCE (no dependencies to avoid re-creation)
  useEffect(() => {
    if (!canvasRef.current) return;
    gameEngineRef.current = new BabylonGameEngine(canvasRef.current);
    
    // Start the Babylon render loop
    gameEngineRef.current.startRenderLoop();
    
    // Apply jukebox modal listener if one was set before engine initialization
    if (gameEngineRef.current && jukeboxModalListenerRef.current) {
      gameEngineRef.current.setJukeboxModalListener(jukeboxModalListenerRef.current);
    }
    
    return () => gameEngineRef.current?.destroy();
  }, []); // Empty deps - initialize only once
  
  // Update position callback when onMove changes (separate effect to avoid engine re-creation)
  useEffect(() => {
    if (gameEngineRef.current) {
      gameEngineRef.current.setOnPositionChange((position) => {
        localPosition.current = position;
        onMove(position);
      });
    }
  }, [onMove]);

  // Initialize position when currentPlayer changes
  useEffect(() => {
    if (currentPlayer) {
      localPosition.current = { x: currentPlayer.position.x, y: currentPlayer.position.y };
    }
  }, [currentPlayer?.walletAddress]); // Only re-run when wallet changes, not position

  // Set current player ID for house color rendering
  useEffect(() => {
    if (gameEngineRef.current) {
      gameEngineRef.current.setCurrentPlayerId(currentPlayer?.id || null);
    }
  }, [currentPlayer?.id]);

  // Update game state (render loop handles rendering automatically)
  useEffect(() => {
    if (gameEngineRef.current) {
      gameEngineRef.current.updateGameState(players, currentPlayer);
    }
  }, [players, currentPlayer]);

  // Expose methods to parent via ref
  useImperativeHandle(ref, () => ({
    handleNetworkRingBlast: (position: { x: number; y: number }, walletAddress?: string) => {
      if (gameEngineRef.current) {
        gameEngineRef.current.handleNetworkRingBlast(position, walletAddress);
      }
    },
    triggerTipAnimation: (fromPlayer: string, toPlayer: string, amount: string, position: { x: number; y: number }) => {
      if (gameEngineRef.current) {
        gameEngineRef.current.triggerTipAnimation(fromPlayer, toPlayer, amount, position);
      }
    },
    getGameEngine: () => {
      return gameEngineRef.current;
    },
    setJukeboxModalListener: (listener: (visible: boolean) => void) => {
      jukeboxModalListenerRef.current = listener;
      // Apply immediately if engine is already initialized
      if (gameEngineRef.current) {
        gameEngineRef.current.setJukeboxModalListener(listener);
      }
    }
  }), []);

  // Set up keyboard event listeners ONCE
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT') {
        return;
      }
      
      const key = event.key.toLowerCase();
      
      
      if (key === 'escape') {
        // Exit pointer lock if active
        if (document.pointerLockElement) {
          document.exitPointerLock();
        }
        // Open settings menu
        setShowSettings(true);
        (document.activeElement as HTMLElement)?.blur();
        event.preventDefault();
        return;
      }
      
      if (key === 'e') {
        // Prevent rapid toggling on key repeat
        if (event.repeat) {
          event.preventDefault();
          return;
        }
        
        // Check for portal collision first (higher priority)
        if (gameEngineRef.current?.checkPathwayCollision(localPosition.current)) {
          window.open('https://www.psxonbase.com/game-auth', '_blank');
          event.preventDefault();
          return;
        }
        // Check for jukebox collision if not near portal
        else if (gameEngineRef.current?.checkJukeboxCollision(localPosition.current)) {
          gameEngineRef.current?.showJukeboxModal();
          event.preventDefault();
          return;
        }
        // Check for crystal collision - open building modal
        else if (gameEngineRef.current) {
          const nearbyBuilding = gameEngineRef.current.getNearbyBuilding(localPosition.current);
          if (nearbyBuilding && (nearbyBuilding.type === 'crystal' || nearbyBuilding.id?.includes('crystal'))) {
            setSelectedBuilding(nearbyBuilding);
            event.preventDefault();
            return;
          }
        }
        // Check for house collision - let HousingManager handle opening
        if (gameEngineRef.current?.checkHouseCollision(localPosition.current)) {
          // Don't prevent default or return - let HousingManager's E-key handler process this
          return;
        }
        
        event.preventDefault();
        return;
      }
      
      if (key === 'p') {
        // Ring blast with cooldown
        const now = Date.now();
        if (now - lastRingBlastRef.current > 2000) {
          lastRingBlastRef.current = now;
          if (gameEngineRef.current && currentPlayerRef.current) {
            gameEngineRef.current.triggerRingBlast(localPosition.current, currentPlayerRef.current.walletAddress);
            // Send network message for multiplayer sync
            onRingBlast?.(localPosition.current);
          }
        }
        event.preventDefault();
        return;
      }
      
      if (key === ' ') {
        // Jump - prevent key repeat to avoid continuous jumping
        if (event.repeat) {
          event.preventDefault();
          return;
        }
        
        if (gameEngineRef.current && currentPlayerRef.current) {
          gameEngineRef.current.triggerJump(currentPlayerRef.current.id);
        }
        event.preventDefault();
        return;
      }
      
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(key)) {
        keysPressed.current.add(key);
        event.preventDefault();
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      keysPressed.current.delete(key);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []); // No dependencies needed

  // Mouse event handlers for right-click tipping
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleRightClick = (event: MouseEvent) => {
      event.preventDefault();
      
      if (!gameEngineRef.current || !currentPlayerRef.current) return;
      
      const rect = canvas.getBoundingClientRect();
      const mouseX = event.clientX - rect.left;
      const mouseY = event.clientY - rect.top;
      
      // Find which player was clicked
      const clickedPlayer = gameEngineRef.current.getPlayerAtScreenPosition(mouseX, mouseY);
      
      if (clickedPlayer && clickedPlayer.walletAddress !== currentPlayerRef.current.walletAddress) {
        // Show context menu
        setContextMenu({
          x: event.clientX,
          y: event.clientY,
          player: clickedPlayer
        });
      }
    };

    const handleClick = (event: MouseEvent) => {
      // Close context menu on any left click
      setContextMenu(null);
      
      // Building info is only opened with E key, not clicks
      // This prevents annoying popups when dragging camera
    };

    canvas.addEventListener('contextmenu', handleRightClick);
    window.addEventListener('click', handleClick);

    return () => {
      canvas.removeEventListener('contextmenu', handleRightClick);
      window.removeEventListener('click', handleClick);
    };
  }, []);

  // Game loop for movement and rendering
  useEffect(() => {
    if (!currentPlayerRef.current || !gameEngineRef.current) {
      return;
    }

    // Cancel any existing animation frame
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    let lastNetworkUpdate = 0;

    const gameLoop = () => {
      let moved = false;
      // Base speed is 1, double it when Shift is held for running
      const isRunning = keysPressed.current.has('shift');
      const speed = isRunning ? 2 : 1;

      // Calculate movement direction
      let dx = 0;
      let dy = 0;
      
      // CAMERA-RELATIVE MOVEMENT (always)
      // Get camera's horizontal rotation angle
      const alpha = gameEngineRef.current?.getCameraAlpha() || 0;
      
      // Calculate forward and right vectors based on camera direction
      // Forward: direction camera is facing (inverted for correct movement)
      const forwardX = -Math.cos(alpha);
      const forwardY = -Math.sin(alpha);
      
      // Right: perpendicular to forward (90 degrees clockwise)
      const rightX = -Math.sin(alpha);
      const rightY = Math.cos(alpha);
      
      // W/S: Forward/Backward relative to camera
      if (keysPressed.current.has('w') || keysPressed.current.has('arrowup')) {
        dx += forwardX;
        dy += forwardY;
      }
      if (keysPressed.current.has('s') || keysPressed.current.has('arrowdown')) {
        dx -= forwardX;
        dy -= forwardY;
      }
      
      // A/D: Left/Right strafe relative to camera
      if (keysPressed.current.has('a') || keysPressed.current.has('arrowleft')) {
        dx -= rightX;
        dy -= rightY;
      }
      if (keysPressed.current.has('d') || keysPressed.current.has('arrowright')) {
        dx += rightX;
        dy += rightY;
      }
      
      // Normalize diagonal movement so you don't move faster diagonally
      if (dx !== 0 || dy !== 0) {
        const length = Math.sqrt(dx * dx + dy * dy);
        dx = (dx / length) * speed;
        dy = (dy / length) * speed;
      }
      
      // Apply movement if any keys pressed
      if (dx !== 0 || dy !== 0) {
        const newX = Math.max(12, Math.min(1988, localPosition.current.x + dx));
        const newY = Math.max(12, Math.min(1988, localPosition.current.y + dy));
        const newPos = { x: newX, y: newY };
        
        // Check for collision with world objects
        if (!gameEngineRef.current?.checkWorldObjectCollision(newPos)) {
          localPosition.current.x = newX;
          localPosition.current.y = newY;
          moved = true;
        }
      }

      if (moved) {
        // Trigger walking sound
        if (gameEngineRef.current) {
          gameEngineRef.current.onPlayerMove();
        }
        
        // Update game state with new position
        if (gameEngineRef.current && currentPlayerRef.current) {
          // Update local game state manager for immediate visual feedback
          gameEngineRef.current.updatePlayerPosition(
            currentPlayerRef.current.id, 
            { x: localPosition.current.x, y: localPosition.current.y }
          );
        }
        
        // Send network updates at 20fps
        const now = Date.now();
        if (now - lastNetworkUpdate > 50) {
          onMove({ x: localPosition.current.x, y: localPosition.current.y });
          lastNetworkUpdate = now;
        }
      }
      
      animationFrameRef.current = requestAnimationFrame(gameLoop);
    };
    
    animationFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [currentPlayer?.walletAddress, onMove]); // Minimal dependencies - only re-run if player identity changes

  return (
    <div className="absolute inset-0">
      <div className="game-world w-full h-full bg-retro-black relative overflow-hidden grass-pattern scanline">
        <canvas
          ref={canvasRef}
          className="w-full h-full pixel-perfect"
          data-testid="canvas-game-world"
          style={{ display: 'block', background: '#0F5A0F' }}
        />
        
        {/* Right-click context menu */}
        {contextMenu && (
          <div
            className="fixed z-50 bg-retro-black border-2 border-retro-green p-2 font-mono"
            style={{
              left: contextMenu.x,
              top: contextMenu.y,
              transform: 'translate(-50%, -100%)'
            }}
          >
            <div className="text-xs text-retro-cyan mb-1">{contextMenu.player.displayName}</div>
            <button
              onClick={() => {
                onPlayerTip?.(contextMenu.player);
                setContextMenu(null);
              }}
              className="w-full text-left px-2 py-1 text-sm text-retro-green hover:bg-retro-green hover:text-retro-black transition-colors"
              data-testid="button-tip-player"
            >
              💰 Tip Player
            </button>
          </div>
        )}

        {/* Building Modal */}
        <BuildingModal
          isOpen={selectedBuilding !== null}
          onClose={() => setSelectedBuilding(null)}
          building={selectedBuilding}
        />

        {/* Settings Modal */}
        <SettingsModal
          isOpen={showSettings}
          onClose={() => setShowSettings(false)}
          settings={settings}
          onSettingsChange={setSettings}
        />

        {showInstructions && (
          <div className="absolute inset-0 bg-black bg-opacity-80 flex items-center justify-center text-center z-10 pointer-events-none">
            <div className="border-2 border-retro-green p-6 bg-retro-black pointer-events-auto">
              <h3 className="text-lg font-bold mb-4 text-retro-green font-mono">
                WELCOME TO THE WORLD
              </h3>
              <div className="text-sm space-y-2 font-mono text-retro-green">
                <p>
                  <span className="text-retro-cyan">MOVEMENT:</span> WASD OR ARROW KEYS
                </p>
                <p>
                  <span className="text-retro-cyan">CHAT:</span> PRESS ENTER TO FOCUS CHAT
                </p>
                <p>
                  <span className="text-retro-cyan">RIGHT-CLICK:</span> TIP PLAYER
                </p>
                <p>
                  <span className="text-retro-cyan">ESCAPE:</span> UNFOCUS CHAT
                </p>
              </div>
              <button
                className="retro-button px-4 py-2 mt-4 bg-retro-black border-2 border-retro-green text-retro-green hover:bg-retro-green hover:text-retro-black font-mono font-bold"
                onClick={() => setShowInstructions(false)}
                data-testid="button-enter-world"
              >
                ENTER WORLD
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}));