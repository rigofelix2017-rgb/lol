import { useCallback, useRef } from 'react';
import { ServerMessage } from '@shared/schema';

interface ConnectionStateHandlers {
  setPing: (ping: number) => void;
  setError: (error: string | null) => void;
  setIsRateLimited: (isRateLimited: boolean) => void;
}

/**
 * Custom hook that handles connection and error-related WebSocket messages:
 * - heartbeat: Update ping time measurement
 * - error: Handle error messages and rate limiting
 */
export function useConnectionState({
  setPing,
  setError,
  setIsRateLimited
}: ConnectionStateHandlers) {
  const pingTimeRef = useRef<number>(0);
  const rateLimitTimeoutRef = useRef<NodeJS.Timeout>();

  const handleConnectionMessage = useCallback((message: ServerMessage) => {
    switch (message.type) {
      case 'heartbeat':
        const now = Date.now();
        if (pingTimeRef.current > 0) {
          setPing(now - pingTimeRef.current);
        }
        break;

      case 'error':
        setError(message.data.message);
        
        if (message.data.code === 'RATE_LIMITED') {
          setIsRateLimited(true);
          if (rateLimitTimeoutRef.current) {
            clearTimeout(rateLimitTimeoutRef.current);
          }
          rateLimitTimeoutRef.current = setTimeout(() => {
            setIsRateLimited(false);
          }, 3000);
        }
        break;
    }
  }, [setPing, setError, setIsRateLimited]);

  // Expose pingTimeRef for external use (e.g., for sending heartbeat)
  const setPingTime = useCallback((time: number) => {
    pingTimeRef.current = time;
  }, []);

  return { 
    handleConnectionMessage, 
    setPingTime,
    rateLimitTimeoutRef,
    pingTimeRef
  };
}