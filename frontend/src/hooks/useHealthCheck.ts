import { useQuery } from '@tanstack/react-query';
import { fetchHealth } from '../services';

/** Checks API availability, retrying once and refreshing every 30 seconds. */
export function useHealthCheck() {
  return useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    retry: 1,
    refetchInterval: 30_000,
  });
}
