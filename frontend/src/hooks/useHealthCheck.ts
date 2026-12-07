import { useQuery } from '@tanstack/react-query';
import { fetchHealth } from '../services';

export function useHealthCheck() {
  return useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    retry: 1,
    refetchInterval: 30_000,
  });
}
