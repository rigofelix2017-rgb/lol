import { useCallback } from 'react';
import { ServerMessage } from '@shared/schema';

interface GameEventsHandlers {
  gameWorldRef: React.RefObject<any>;
  setError: (error: string | null) => void;
}

/**
 * Custom hook that handles game event-related WebSocket messages:
 * - ring_blast: Handle incoming ring blast from other players
 * - jukebox events: Handle global jukebox music synchronization
 */
export function useGameEvents({ gameWorldRef, setError }: GameEventsHandlers) {
  const handleGameEvent = useCallback((message: ServerMessage) => {
    switch (message.type) {
      case 'ring_blast':
        // Handle incoming ring blast from other players
        if (gameWorldRef.current && message.data.position) {
          gameWorldRef.current.handleNetworkRingBlast(message.data.position);
        }
        break;

      case 'jukebox_song_started':
        // Handle global jukebox song start
        if (gameWorldRef.current) {
          gameWorldRef.current.handleJukeboxSongStart(message.data);
        }
        break;

      case 'jukebox_song_ended':
        // Handle global jukebox song end
        if (gameWorldRef.current) {
          gameWorldRef.current.handleJukeboxSongEnd(message.data);
        }
        break;

      case 'jukebox_queue_updated':
        // Handle jukebox queue updates for global sync
        if (gameWorldRef.current) {
          gameWorldRef.current.handleJukeboxQueueUpdate(message.data);
        }
        break;
    }
  }, [gameWorldRef, setError]);

  return { handleGameEvent };
}