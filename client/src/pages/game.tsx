import { useState, useEffect, useCallback, useRef } from 'react';
import { ServerMessage, ChatMessage, ClientMessage } from '@shared/schema';
import { VoidSplashScreen } from '@/components/void-splash-screen';
import { BetaNoticeModal } from '@/components/beta-notice-modal';
import { EpilepsyWarningModal } from '@/components/epilepsy-warning-modal';
import { GameHUD } from '@/components/game-hud';
import { GameInterface } from '@/components/game-interface';
import { ErrorOverlay } from '@/components/error-overlay';
import { TippingModal } from '@/components/tipping-modal';
import { TipsManagementModal } from '@/components/tips-management-modal';
import { TokenAdminModal } from '@/components/token-admin-modal';
import { CoinbaseWalletConnection } from '@/components/coinbase-wallet-connection';
import { useWebSocket } from '@/hooks/use-websocket';
import { usePlayerState, storeAuthDataForSession } from '@/hooks/use-player-state';
import { useChatHandler } from '@/hooks/use-chat-handler';
import { useGameEvents } from '@/hooks/use-game-events';
import { useConnectionState } from '@/hooks/use-connection-state';
import { GamePlayer } from '@/lib/game';

// Utility function moved inline since web3 utils removed
const truncateAddress = (address: string) => {
  if (!address) return '';
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
};
import { useTippingContract, TipEvent } from '@/lib/tipping-contract';
import { useToast } from '@/hooks/use-toast';
import { useGlobalAudioPlayer } from '@/components/global-audio-player';
import { AudioWidget } from '@/components/audio-widget';
import { isCookieTrue, setCookie, BETA_NOTICE_COOKIE, EPILEPSY_WARNING_COOKIE } from '@/lib/cookie-utils';
import { useSession } from '@/hooks/use-session';


export default function Game() {
  // Check for existing session to auto-skip intros
  const { session, isLoading: isSessionLoading, hasSession } = useSession();
  
  // Don't render anything until session check completes
  const [betaNoticeAcknowledged, setBetaNoticeAcknowledged] = useState(() => isCookieTrue(BETA_NOTICE_COOKIE));
  const [epilepsyWarningAcknowledged, setEpilepsyWarningAcknowledged] = useState(() => isCookieTrue(EPILEPSY_WARNING_COOKIE));
  const [voidIntroCompleted, setVoidIntroCompleted] = useState(false);
  
  // Using Coinbase CDP embedded wallet
  const [hasConnected, setHasConnected] = useState(false); // Track if we've connected with Coinbase wallet
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [currentPlayer, setCurrentPlayer] = useState<GamePlayer | null>(null);
  const [players, setPlayers] = useState<GamePlayer[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [proximityChatMessages, setProximityChatMessages] = useState<ChatMessage[]>([]);
  const [nearbyPlayers, setNearbyPlayers] = useState<string[]>([]);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'connecting' | 'disconnected'>('disconnected');
  const [error, setError] = useState<string | null>(null);
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [ping, setPing] = useState(0);
  const [isTippingModalOpen, setIsTippingModalOpen] = useState(false);
  const [selectedPlayerForTip, setSelectedPlayerForTip] = useState<GamePlayer | null>(null);
  const [isTipsManagementModalOpen, setIsTipsManagementModalOpen] = useState(false);
  const [isTokenAdminModalOpen, setIsTokenAdminModalOpen] = useState(false);
  const gameWorldRef = useRef<any>(null);
  const { toast } = useToast();
  const { initializePlayer } = useGlobalAudioPlayer();
  const { contract: tippingContract, isInitialized: isTippingContractInitialized } = useTippingContract();

  // Use a ref to store the latest sendMessage function to avoid stale closures
  const sendMessageRef = useRef<((message: ClientMessage) => void) | null>(null);
  
  // Initialize focused WebSocket message handlers (before WebSocket setup)
  const { handlePlayerMessage } = usePlayerState({
    setCurrentPlayer,
    setPlayers,
    setChatMessages,
    setConnectionStatus,
    setError,
    sendMessage: (message: ClientMessage) => sendMessageRef.current?.(message) // Use ref to avoid stale closures
  });

  const { handleChatMessage: handleIncomingChatMessage } = useChatHandler({
    setChatMessages,
    setProximityChatMessages,
    setNearbyPlayers
  });

  const { handleGameEvent } = useGameEvents({
    gameWorldRef,
    setError
  });

  const { handleConnectionMessage, setPingTime, rateLimitTimeoutRef, pingTimeRef } = useConnectionState({
    setPing,
    setError,
    setIsRateLimited
  });

  // Unified message handler that delegates to focused handlers - handlers are now available immediately
  const handleWebSocketMessage = useCallback((message: ServerMessage) => {
    // Try each handler in sequence - each handles only their message types
    handlePlayerMessage(message);
    handleIncomingChatMessage(message);
    handleGameEvent(message);
    handleConnectionMessage(message);
    
    // Handle jukebox messages for global audio player
    if (message.type === 'jukebox_song_started' || 
        message.type === 'jukebox_queue_updated' || 
        message.type === 'jukebox_song_ended') {
      // Force refresh the queue data to update global audio player
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('jukebox-update', { 
          detail: { type: message.type, data: message.data } 
        }));
      }
    }
  }, [handlePlayerMessage, handleIncomingChatMessage, handleGameEvent, handleConnectionMessage]);

  const { sendMessage, isConnected, error: wsError } = useWebSocket(handleWebSocketMessage);
  
  // Update the ref when sendMessage changes
  useEffect(() => {
    sendMessageRef.current = sendMessage;
  }, [sendMessage]);

  // Auto-skip all intros and reconnect if user has valid session - runs BEFORE WebSocket connection
  useEffect(() => {
    if (!isSessionLoading && hasSession && session) {
      console.log('🚀 Valid session found - auto-skipping all intros');
      
      // Skip all intro screens immediately
      setBetaNoticeAcknowledged(true);
      setEpilepsyWarningAcknowledged(true);
      setVoidIntroCompleted(true);
      
      // Persist the skip in cookies so they don't flash on next reload
      setCookie(BETA_NOTICE_COOKIE, 'true', 365);
      setCookie(EPILEPSY_WARNING_COOKIE, 'true', 365);
    }
  }, [isSessionLoading, hasSession, session]);
  
  // Auto-connect to game once WebSocket is ready and session exists
  useEffect(() => {
    if (!isSessionLoading && hasSession && session && isConnected && !hasConnected) {
      console.log('🎮 Auto-reconnecting to game with session');
      
      // Auto-connect to game
      setConnectionStatus('connecting');
      setHasConnected(true);
      setWalletAddress(session.walletAddress);
      initializePlayer();
      
      // Store auth data for session restoration
      const sessionTimestamp = Date.now();
      storeAuthDataForSession({
        walletAddress: session.walletAddress,
        signature: `coinbase_${session.walletAddress.slice(2, 8)}_${sessionTimestamp}`,
        nonce: `coinbase_auth_${sessionTimestamp}`
      });
      
      // Auto-send connect_account to rejoin the game
      sendMessage({
        type: 'connect_account',
        data: {
          walletAddress: session.walletAddress,
          signature: `coinbase_${session.walletAddress.slice(2, 8)}_${sessionTimestamp}`,
          nonce: `coinbase_auth_${sessionTimestamp}`
        }
      });
    }
  }, [isSessionLoading, hasSession, session, isConnected, hasConnected, sendMessage, initializePlayer]);

  // Unified session and localStorage persistence check (fallback for edge cases)
  useEffect(() => {
    if (voidIntroCompleted && !hasConnected && isConnected && !hasSession) {
      checkExistingSessionOrLocalStorage();
    }
  }, [voidIntroCompleted, hasConnected, isConnected, hasSession]);

  const handleWalletConnected = (connectedWalletAddress: string) => {
    console.log('🔗 Wallet connected:', connectedWalletAddress);
    setWalletAddress(connectedWalletAddress);
    setHasConnected(true);
    setConnectionStatus('connecting');
    initializePlayer();
  };

  const checkExistingSessionOrLocalStorage = async () => {
    try {
      // First priority: Check for existing HTTP session
      const sessionResponse = await fetch('/api/session/me', {
        credentials: 'include'
      });

      if (sessionResponse.ok) {
        const sessionData = await sessionResponse.json();
        console.log('✅ Found existing HTTP session:', sessionData.sessionId);
        
        // Auto-reconnect via session
        setConnectionStatus('connecting');
        setHasConnected(true);
        initializePlayer();
        
        // Store auth data for session restoration - simplified for Coinbase wallet
        storeAuthDataForSession({
          walletAddress: sessionData.walletAddress,
          signature: `coinbase_${sessionData.walletAddress.slice(2, 8)}`,
          nonce: 'session_restore'
        });
        
        // Auto-send connect_account to rejoin the game
        sendMessage({
          type: 'connect_account',
          data: {
            walletAddress: sessionData.walletAddress,
            signature: `coinbase_${sessionData.walletAddress.slice(2, 8)}`,
            nonce: 'session_restore'
          }
        });
        
        console.log('🔄 Auto-reconnecting with HTTP session data');
        return; // Session found, skip localStorage check
      }
    } catch (error) {
      console.warn('Failed to check existing session:', error);
    }

    // No session data found - user will need to authenticate with Coinbase wallet
    console.log('💭 No existing session found - user will need to authenticate with Coinbase wallet');
    // Keep hasConnected as false to show authentication screen
  };

  // Handle void intro completion - show connection splash
  const handleVoidIntroComplete = useCallback(() => {
    setVoidIntroCompleted(true);
    // Don't immediately show splash - let session check decide
  }, []);

  // Simplified handler for void intro completion - now starts directly
  const handleStartGame = useCallback(() => {
    setConnectionStatus('connecting');
    setHasConnected(true);
    
    // Initialize global audio player when user enters the world
    console.log('🎵 User entering world - initializing global audio player...');
    initializePlayer();
    
    // Embedded wallet creation and connection is automatic via server
  }, [initializePlayer]);

  const handleMove = useCallback((position: { x: number; y: number }) => {
    if (currentPlayer) {
      const playerAddress = currentPlayer.walletAddress;
      
      // Update local position immediately for smooth movement
      setCurrentPlayer(prev => prev ? { ...prev, position } : null);
      setPlayers(prev => prev.map(player => 
        player.walletAddress === playerAddress
          ? { ...player, position }
          : player
      ));

      // Send to server
      sendMessage({
        type: 'move',
        data: { position }
      });
    }
  }, [currentPlayer, sendMessage]);

  const handleChatMessage = useCallback((message: string) => {
    sendMessage({
      type: 'chat',
      data: { message }
    });
  }, [sendMessage]);

  const handleProximityMessage = useCallback((message: string) => {
    sendMessage({
      type: 'proximity_chat',
      data: { message }
    });
  }, [sendMessage]);

  const handleRingBlast = useCallback((position: { x: number; y: number }) => {
    sendMessage({
      type: 'ring_blast',
      data: { position }
    });
  }, [sendMessage]);


  const handlePlayerTip = useCallback((player: GamePlayer) => {
    if (player.walletAddress === currentPlayer?.walletAddress) {
      toast({
        title: 'Cannot Tip Yourself',
        description: 'You cannot tip yourself!',
        variant: 'destructive',
      });
      return;
    }
    
    setSelectedPlayerForTip(player);
    setIsTippingModalOpen(true);
  }, [currentPlayer]);

  const handleCloseTippingModal = useCallback(() => {
    setIsTippingModalOpen(false);
    setSelectedPlayerForTip(null);
  }, []);

  const handleOpenTipsManagement = useCallback(() => {
    setIsTipsManagementModalOpen(true);
  }, []);

  const handleCloseTipsManagement = useCallback(() => {
    setIsTipsManagementModalOpen(false);
  }, []);

  const handleOpenTokenAdmin = useCallback(() => {
    setIsTokenAdminModalOpen(true);
  }, []);

  const handleCloseTokenAdmin = useCallback(() => {
    setIsTokenAdminModalOpen(false);
  }, []);


  const handleDisconnect = useCallback(async () => {
    try {
      // Call logout endpoint to clear server session
      await fetch('/api/session', {
        method: 'DELETE',
        credentials: 'include'
      });
    } catch (error) {
      console.warn('Failed to logout on server:', error);
    }
    
    // Clear all cookies for current domain
    document.cookie.split(";").forEach(function(c) { 
      document.cookie = c.replace(/^ +/, "").replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/"); 
    });
    
    // Then reload the page to show all intro screens again
    window.location.reload();
  }, []);

  // Send periodic heartbeat
  useEffect(() => {
    if (!isConnected) return;

    const heartbeatInterval = setInterval(() => {
      pingTimeRef.current = Date.now();
      sendMessage({
        type: 'heartbeat',
        data: {}
      });
    }, 30000);

    return () => clearInterval(heartbeatInterval);
  }, [isConnected, sendMessage]);

  // Listen for tipping contract events when contract is ready
  useEffect(() => {
    let cleanupFunction: (() => void) | null = null;

    // Only listen for tip events when contract is initialized and we have external wallet
    if (currentPlayer && isTippingContractInitialized && currentPlayer.walletType === 'external') {
      console.log('Setting up tip event listener for external wallet...');
      
      // Listen for tip events
      cleanupFunction = tippingContract.onTipSent((tipEvent: TipEvent) => {
            // Find player names for display
            const fromPlayer = players.find(p => p.walletAddress.toLowerCase() === tipEvent.from.toLowerCase());
            const toPlayer = players.find(p => p.walletAddress.toLowerCase() === tipEvent.to.toLowerCase());
            
            const fromName = fromPlayer?.displayName || truncateAddress(tipEvent.from);
            const toName = toPlayer?.displayName || truncateAddress(tipEvent.to);
            
            // Trigger tip animation - use recipient position if available, otherwise sender position
            if (gameWorldRef.current) {
              const animationPosition = toPlayer?.position || fromPlayer?.position;
              if (animationPosition) {
                gameWorldRef.current.triggerTipAnimation(
                  tipEvent.from,
                  tipEvent.to,
                  tipEvent.amount,
                  animationPosition
                );
              }
            }
            
            // Show tip notification
            toast({
              title: '💰 Tip Sent!',
              description: `${fromName} tipped ${toName} ${tipEvent.amount} ${tipEvent.tokenSymbol || 'ETH'}${tipEvent.message ? ': "' + tipEvent.message + '"' : ''}`,
            });
            
            // Add to chat as system message
            const tipChatMessage: ChatMessage = {
              id: tipEvent.txHash,
              playerId: 'system', // System message - use system as playerId
              walletAddress: 'system',
              displayName: 'SYSTEM',
              message: `💰 ${fromName} tipped ${toName} ${tipEvent.amount} ${tipEvent.tokenSymbol || 'ETH'}`,
              timestamp: tipEvent.timestamp * 1000
            };
            setChatMessages(prev => [...prev, tipChatMessage]);
      });
    }

    return () => {
      if (cleanupFunction) {
        cleanupFunction();
      }
    };
  }, [currentPlayer, isTippingContractInitialized, players, tippingContract]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Don't trigger shortcuts when user is typing in an input field
      const target = event.target as HTMLElement;
      const isTyping = target.tagName === 'INPUT' || 
                      target.tagName === 'TEXTAREA' || 
                      target.tagName === 'SELECT' ||
                      target.isContentEditable;
      
      // Ctrl+A (or Cmd+A on Mac) to open admin panel
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
        event.preventDefault();
        handleOpenTokenAdmin();
      }
      
      // C key to toggle camera mode (free camera vs follow mode) - only when not typing
      if (!isTyping && event.key.toLowerCase() === 'c' && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
        event.preventDefault();
        const gameEngine = gameWorldRef.current?.getGameEngine?.();
        if (gameEngine) {
          gameEngine.toggleCameraMode();
          const mode = gameEngine.getCameraMode();
          const titles: Record<string, string> = {
            'follow': '🎮 Follow Camera',
            'free': '📷 Free Camera',
            'firstPerson': '👁️ First-Person View'
          };
          const descriptions: Record<string, string> = {
            'follow': 'Camera follows your character',
            'free': 'Drag to rotate, scroll to zoom',
            'firstPerson': 'Immersive first-person view'
          };
          toast({
            title: titles[mode] || '🎮 Camera Mode',
            description: descriptions[mode] || '',
          });
        }
      }
      
      // V key to toggle first-person mode - only when not typing
      if (!isTyping && event.key.toLowerCase() === 'v' && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
        event.preventDefault();
        const gameEngine = gameWorldRef.current?.getGameEngine?.();
        if (gameEngine) {
          gameEngine.toggleFirstPersonMode();
          const mode = gameEngine.getCameraMode();
          toast({
            title: mode === 'firstPerson' ? '👁️ First-Person View' : '🎮 Follow Camera',
            description: mode === 'firstPerson' ? 'Immersive first-person view' : 'Camera follows your character',
          });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleOpenTokenAdmin]);

  // Update connection status based on WebSocket state
  useEffect(() => {
    if (wsError) {
      setConnectionStatus('disconnected');
      setError(wsError);
    } else if (isConnected && !currentPlayer) {
      setConnectionStatus('connecting');
    } else if (isConnected && currentPlayer) {
      setConnectionStatus('connected');
    }
  }, [isConnected, wsError, currentPlayer]);

  // Wait for session check to complete before showing any intro screens
  // This prevents modals from flashing when a returning user has a valid session
  if (isSessionLoading) {
    return (
      <div className="fixed inset-0 z-50 bg-retro-black flex items-center justify-center">
        <div className="text-retro-green font-mono text-xl animate-pulse">
          Loading...
        </div>
      </div>
    );
  }

  // Skip all intro screens if user has a valid session
  if (!hasSession) {
    // Show beta notice modal first (only for new/logged-out users)
    if (!betaNoticeAcknowledged) {
      return (
        <BetaNoticeModal
          onAcknowledge={() => {
            setCookie(BETA_NOTICE_COOKIE, 'true');
            setBetaNoticeAcknowledged(true);
          }}
        />
      );
    }

    // Show epilepsy warning after beta notice is acknowledged
    if (!epilepsyWarningAcknowledged) {
      return (
        <EpilepsyWarningModal
          onAcknowledge={() => {
            setCookie(EPILEPSY_WARNING_COOKIE, 'true');
            setEpilepsyWarningAcknowledged(true);
          }}
        />
      );
    }

    // Show void intro after epilepsy warning is acknowledged
    if (!voidIntroCompleted) {
      return (
        <VoidSplashScreen
          onComplete={handleVoidIntroComplete}
        />
      );
    }

    // Show Coinbase wallet authentication if not connected
    if (!hasConnected) {
      return (
        <CoinbaseWalletConnection 
          onWalletConnected={handleWalletConnected}
          sendMessage={sendMessage}
          isConnected={isConnected}
        />
      );
    }
  }

  // Simplified - void intro leads directly to game

  // If we haven't connected yet, show a loading state
  if (!hasConnected) {
    return (
      <div className="fixed inset-0 z-50 bg-retro-black flex items-center justify-center">
        <div className="text-retro-green font-mono text-2xl">
          Connecting...
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-screen relative bg-retro-black text-retro-green font-mono">
      {/* 3D Spinning VOID Banner */}
      <div className="void-banner" aria-hidden data-testid="text-void-coming-soon">
        <div className="void-3d">
          <span className="void-text">$VOID coming soon</span>
        </div>
      </div>

      {/* Top HUD */}
      <GameHUD
        players={players}
        currentPlayer={currentPlayer}
        onOpenTipsManagement={handleOpenTipsManagement}
        onDisconnect={handleDisconnect}
      />

      {/* Game Interface */}
      <GameInterface
        gameWorldRef={gameWorldRef}
        players={players}
        currentPlayer={currentPlayer}
        chatMessages={chatMessages}
        proximityChatMessages={proximityChatMessages}
        nearbyPlayers={nearbyPlayers}
        isRateLimited={isRateLimited}
        onMove={handleMove}
        onRingBlast={handleRingBlast}
        onPlayerTip={handlePlayerTip}
        onSendMessage={handleChatMessage}
        onSendProximityMessage={handleProximityMessage}
      />


      {/* Error Overlay */}
      <ErrorOverlay
        error={error}
        onClose={() => setError(null)}
      />

      {/* Tipping Modal */}
      {selectedPlayerForTip && (
        <TippingModal
          isOpen={isTippingModalOpen}
          onClose={handleCloseTippingModal}
          recipientAddress={selectedPlayerForTip.walletAddress}
          recipientName={selectedPlayerForTip.displayName}
        />
      )}

      {/* Tips Management Modal */}
      {currentPlayer && (
        <TipsManagementModal
          isOpen={isTipsManagementModalOpen}
          onClose={handleCloseTipsManagement}
          currentPlayerAddress={currentPlayer.walletAddress}
          players={players}
        />
      )}

      {/* Token Admin Modal */}
      {currentPlayer && (
        <TokenAdminModal
          isOpen={isTokenAdminModalOpen}
          onClose={handleCloseTokenAdmin}
          currentPlayerAddress={currentPlayer.walletAddress}
        />
      )}

      {/* Audio Widget - positioned outside game canvas area */}
      <AudioWidget />
    </div>
  );
}
