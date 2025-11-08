import type { RefObject } from 'react';
import { useState, useEffect, useCallback } from 'react';
import { GameWorld } from '@/components/game-world';
import { ChatInterface } from '@/components/chat-interface';
import { ProximityChatInterface } from '@/components/proximity-chat-interface';
import { SocialHub } from '@/components/social-hub';
import { ChatSocialWidget } from '@/components/chat-social-widget';
import { Jukebox } from '@/components/jukebox';
import { MobileControls } from '@/components/mobile-controls';
import { MobileOverlays } from '@/components/mobile-overlays';
import { MobileNavigation } from '@/components/mobile-navigation';
import { HousingManager } from '@/components/housing-manager';
import { useIsMobile } from '@/hooks/use-mobile';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { GamePlayer } from '@/lib/game';
import type { Pseudo3DObject } from '@/lib/object-3d-renderer';

// Note: ChatMessage type should be extracted to shared types to prevent duplication
interface ChatMessage {
  id: string;
  walletAddress: string;
  displayName: string;
  message: string;
  timestamp: number;
}

interface GameInterfaceProps {
  gameWorldRef: RefObject<any>;
  players: GamePlayer[];
  currentPlayer: GamePlayer | null;
  chatMessages: ChatMessage[];
  proximityChatMessages: ChatMessage[];
  nearbyPlayers: string[];
  isRateLimited: boolean;
  onMove: (position: { x: number; y: number }) => void;
  onRingBlast: (position: { x: number; y: number }) => void;
  onPlayerTip: (player: GamePlayer) => void;
  onSendMessage: (message: string) => void;
  onSendProximityMessage: (message: string) => void;
}

export function GameInterface({
  gameWorldRef,
  players,
  currentPlayer,
  chatMessages,
  proximityChatMessages,
  nearbyPlayers,
  isRateLimited,
  onMove,
  onRingBlast,
  onPlayerTip,
  onSendMessage,
  onSendProximityMessage
}: GameInterfaceProps) {
  const [isJukeboxModalOpen, setIsJukeboxModalOpen] = useState(false);
  const [houseObjects, setHouseObjects] = useState<Pseudo3DObject[]>([]);
  const [isInHouse, setIsInHouse] = useState(false);
  const isMobile = useIsMobile();

  // Get house objects from game engine
  useEffect(() => {
    const gameEngine = gameWorldRef.current?.getGameEngine?.();
    if (gameEngine) {
      const houses = gameEngine.getHouseObjects?.() || [];
      setHouseObjects(houses);
    }
  }, [gameWorldRef]);

  // Update house objects periodically to keep in sync with game engine
  useEffect(() => {
    const interval = setInterval(() => {
      const gameEngine = gameWorldRef.current?.getGameEngine?.();
      if (gameEngine) {
        const houses = gameEngine.getHouseObjects?.() || [];
        setHouseObjects(houses);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [gameWorldRef]);

  const handleUpdateHouseData = useCallback((houseSlot: number, accountId: string | null, ownerName: string | null) => {
    const gameEngine = gameWorldRef.current?.getGameEngine?.();
    if (gameEngine) {
      gameEngine.updateHouseMetadata?.(houseSlot, accountId, ownerName);
      // Update local state to trigger re-render
      const houses = gameEngine.getHouseObjects?.() || [];
      setHouseObjects(houses);
    }
  }, []);

  // Mobile control handlers - these adapt mobile input to work with existing keyboard logic
  const handleMobileMove = (direction: { x: number; y: number }) => {
    if (currentPlayer) {
      // Calculate new position based on current position + direction vector
      const currentPos = currentPlayer.position;
      const newPosition = {
        x: currentPos.x + direction.x,
        y: currentPos.y + direction.y
      };
      onMove(newPosition);
    }
  };

  const handleMobileInteract = () => {
    // Simulate pressing the 'E' key for interactions
    if (gameWorldRef.current) {
      const gameEngine = gameWorldRef.current.getGameEngine?.();
      if (gameEngine) {
        const currentPos = currentPlayer?.position;
        if (currentPos) {
          // Check for portal collision first (higher priority)
          if (gameEngine.checkPathwayCollision?.(currentPos)) {
            window.open('https://www.psxonbase.com/game-auth', '_blank');
          }
          // Check for jukebox collision if not near portal
          else if (gameEngine.checkJukeboxCollision?.(currentPos)) {
            gameEngine.showJukeboxModal?.();
          }
        }
      }
    }
  };

  const handleMobileRingBlast = () => {
    if (currentPlayer) {
      onRingBlast(currentPlayer.position);
    }
  };


  // Set up jukebox modal listener
  useEffect(() => {
    const listener = (visible: boolean) => {
      setIsJukeboxModalOpen(visible);
    };
    
    gameWorldRef.current?.setJukeboxModalListener?.(listener);
    
    // Cleanup function to remove listener
    return () => {
      gameWorldRef.current?.setJukeboxModalListener?.(() => {});
    };
  }, [gameWorldRef]);

  // Handle Escape key to close jukebox modal
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isJukeboxModalOpen) {
        const gameEngine = gameWorldRef.current?.getGameEngine?.();
        gameEngine?.hideJukeboxModal();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isJukeboxModalOpen, gameWorldRef]);

  return (
    <>
      {/* Game World - hidden when inside a house */}
      {!isInHouse && (
        <GameWorld
          ref={gameWorldRef}
          players={players}
          currentPlayer={currentPlayer}
          onMove={onMove}
          onRingBlast={onRingBlast}
          onPlayerTip={onPlayerTip}
        />
      )}

      {/* Desktop Unified Chat & Social Widget */}
      {!isMobile && (
        <ChatSocialWidget
          messages={chatMessages}
          onSendMessage={onSendMessage}
          isRateLimited={isRateLimited}
          players={players}
          currentPlayer={currentPlayer}
          onPlayerTip={onPlayerTip}
        />
      )}

      {/* Mobile Overlays System */}
      <MobileOverlays
        chatMessages={chatMessages}
        proximityChatMessages={proximityChatMessages}
        nearbyPlayers={nearbyPlayers}
        onSendMessage={onSendMessage}
        onSendProximityMessage={onSendProximityMessage}
        isRateLimited={isRateLimited}
        players={players}
        currentPlayer={currentPlayer}
        onPlayerTip={onPlayerTip}
      />

      {/* Navigation - renders on both desktop and mobile */}
      <MobileNavigation />

      {/* Proximity Chat Interface - shown when there are nearby players (desktop only) */}
      {!isMobile && (
        <ProximityChatInterface
          messages={proximityChatMessages}
          nearbyPlayers={nearbyPlayers}
          onSendMessage={onSendProximityMessage}
          isRateLimited={isRateLimited}
          visible={nearbyPlayers.length > 0}
        />
      )}

      {/* Jukebox Modal */}
      <Dialog open={isJukeboxModalOpen} onOpenChange={(open) => {
        if (!open) {
          // Update local state immediately for resilient UI
          setIsJukeboxModalOpen(false);
          // Also notify GameEngine to keep state in sync
          const gameEngine = gameWorldRef.current?.getGameEngine?.();
          gameEngine?.hideJukeboxModal();
        }
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="modal-jukebox">
          <DialogTitle className="sr-only">Jukebox</DialogTitle>
          <DialogDescription className="sr-only">
            Search and purchase songs to add to the jukebox queue
          </DialogDescription>
          <Jukebox 
            currentPlayer={currentPlayer ? {
              walletAddress: currentPlayer.walletAddress,
              displayName: currentPlayer.displayName
            } : null}
            isAdmin={false}
          />
        </DialogContent>
      </Dialog>

      {/* Mobile Controls - only render on mobile */}
      {isMobile && (
        <MobileControls
          onMove={handleMobileMove}
          onInteract={handleMobileInteract}
          onRingBlast={handleMobileRingBlast}
        />
      )}

      {/* Housing Manager */}
      {currentPlayer && (
        <HousingManager
          currentAccountId={currentPlayer.id}
          playerName={currentPlayer.displayName}
          currentPlayer={currentPlayer}
          houseObjects={houseObjects}
          onUpdateHouseData={handleUpdateHouseData}
          onViewChange={(view) => setIsInHouse(view === 'house' || view === 'shop')}
        />
      )}

    </>
  );
}