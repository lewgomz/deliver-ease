import { useQuery } from '@tanstack/react-query';
import { stopsApi } from '../api/stops.api';

export function useStopPackages(stopId: string) {
  return useQuery({
    queryKey: ['stops', stopId, 'packages'],
    queryFn: () => stopsApi.getPackages(stopId),
    enabled: Boolean(stopId),
  });
}
