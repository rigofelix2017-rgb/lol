import { useQuery } from '@tanstack/react-query';

interface SessionData {
  sessionId: string;
  walletAddress: string;
  lastActive: string;
}

export function useSession() {
  const { data, isLoading, error } = useQuery<SessionData>({
    queryKey: ['/api/session/me'],
    retry: false,
    staleTime: 0,
  });

  return {
    session: data || null,
    isLoading,
    hasSession: !!data && !error,
  };
}
