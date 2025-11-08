import { useQuery } from '@tanstack/react-query';

interface PlayerXPResponse {
  walletAddress: string;
  xp: number;
}

export function usePlayerXP(walletAddress: string | null) {
  return useQuery<PlayerXPResponse>({
    queryKey: ['/api/inventory', walletAddress, 'xp'],
    enabled: !!walletAddress, // Only fetch when walletAddress is available
    staleTime: 30000, // Cache for 30 seconds
    refetchInterval: 60000, // Refetch every minute
  });
}