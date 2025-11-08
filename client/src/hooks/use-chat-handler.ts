import { useCallback } from 'react';
import { ServerMessage, ChatMessage } from '@shared/schema';

interface ChatHandlerProps {
  setChatMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  setProximityChatMessages?: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  setNearbyPlayers?: React.Dispatch<React.SetStateAction<string[]>>;
}

/**
 * Custom hook that handles chat-related WebSocket messages:
 * - chat_message: Add new chat message to the messages list
 * - proximity_chat_message: Add proximity chat message and update nearby players
 */
export function useChatHandler({ 
  setChatMessages, 
  setProximityChatMessages, 
  setNearbyPlayers 
}: ChatHandlerProps) {
  const handleChatMessage = useCallback((message: ServerMessage) => {
    if (message.type === 'chat_message') {
      setChatMessages(prev => [...prev, message.data.message]);
    } else if (message.type === 'proximity_chat_message') {
      // Handle proximity chat messages
      if (setProximityChatMessages) {
        setProximityChatMessages(prev => [...prev, message.data.message]);
      }
      // Update nearby players list
      if (setNearbyPlayers) {
        setNearbyPlayers(message.data.nearbyPlayers);
      }
    } else if (message.type === 'proximity_update') {
      // Handle proximity updates (sent when players move)
      if (setNearbyPlayers) {
        setNearbyPlayers(message.data.nearbyPlayers);
      }
    }
  }, [setChatMessages, setProximityChatMessages, setNearbyPlayers]);

  return { handleChatMessage };
}