import { useCallback } from 'react';
import { ServerMessage, ClientMessage, ChatMessage } from '@shared/schema';
import type { GamePlayer } from '@/lib/game';

// Store authentication data for session creation - simplified for Coinbase wallet
let pendingAuthData: {
  walletAddress: string;
  signature: string;
  nonce: string;
} | null = null;

// Create session after successful authentication
async function createSessionAfterAuth(player: GamePlayer): Promise<void> {
  if (!pendingAuthData) {
    console.warn('No auth data available for session creation');
    return;
  }

  try {
    const response = await fetch('/api/session/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(pendingAuthData),
      credentials: 'include', // Include cookies
    });

    if (response.ok) {
      const result = await response.json();
      console.log('✅ Session created successfully:', result.sessionId);
      
      // Clear pending auth data after successful session creation
      pendingAuthData = null;
    } else {
      const error = await response.json();
      console.warn('Session creation failed:', error.error);
    }
  } catch (error) {
    console.warn('Failed to create session:', error);
  }
}

// Store auth data when sending connect_account message - simplified for Coinbase wallet
export function storeAuthDataForSession(authData: {
  walletAddress: string;
  signature: string;
  nonce: string;
}) {
  pendingAuthData = authData;
}

interface PlayerStateHandlers {
  setCurrentPlayer: (player: GamePlayer | null) => void;
  setPlayers: React.Dispatch<React.SetStateAction<GamePlayer[]>>;
  setChatMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  setConnectionStatus: (status: 'connected' | 'connecting' | 'disconnected') => void;
  setError: (error: string | null) => void;
  sendMessage: (message: ClientMessage) => void; // Add WebSocket send function
}

/**
 * Custom hook that handles player-related WebSocket messages:
 * - account_initialized: Initialize game state with player data (replaces wallet_verified/guest_connected)
 * - user_joined: Add new player to the game
 * - user_left: Remove player from the game
 * - user_moved: Update player position
 */
export function usePlayerState(handlers: PlayerStateHandlers) {
  const {
    setCurrentPlayer,
    setPlayers,
    setChatMessages,
    setConnectionStatus,
    setError,
    sendMessage
  } = handlers;

  const handlePlayerMessage = useCallback((message: ServerMessage) => {
    switch (message.type) {
      // Embedded wallet creation removed - now using Coinbase embedded wallet

      case 'account_initialized':
        // Handle unified account initialization (replaces wallet_verified/guest_connected)
        console.log('🎉 Account initialized - connected to world');
        console.log('🎮 Player data:', message.data.player);
        console.log('👥 Players list:', message.data.players);
        
        setCurrentPlayer(message.data.player);
        setPlayers(message.data.players);
        setChatMessages(message.data.chatHistory);
        setConnectionStatus('connected');
        setError(null);
        
        // Create HTTP session for persistence across browser sessions
        createSessionAfterAuth(message.data.player).catch(err => 
          console.warn('Failed to create session:', err)
        );
        
        // Note: Coinbase wallet handles authentication internally
        break;

      case 'user_joined':
        setPlayers(prev => {
          const filtered = prev.filter(p => p.id !== message.data.player.id);
          return [...filtered, message.data.player];
        });
        break;

      case 'user_left':
        setPlayers(prev => prev.filter(p => p.id !== message.data.playerId));
        break;

      case 'user_moved':
        setPlayers(prev => prev.map(player => 
          player.id === message.data.playerId
            ? { ...player, position: message.data.position }
            : player
        ));
        break;
    }
  }, [setCurrentPlayer, setPlayers, setChatMessages, setConnectionStatus, setError, sendMessage]);

  return { handlePlayerMessage };
}