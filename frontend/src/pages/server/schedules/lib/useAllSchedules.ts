import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import getAllSchedules from '@/api/server/schedules/getAllSchedules.ts';
import { useServerStore } from '@/stores/server.ts';
import type { Schedule } from '../types.ts';
import { allSchedulesKey } from './queries.ts';

export function useAllSchedules(enabled = true) {
  const serverUuid = useServerStore((state) => state.server.uuid);

  return useQuery({
    queryKey: allSchedulesKey(serverUuid),
    queryFn: () => getAllSchedules(serverUuid),
    enabled,
  });
}

export function useScheduleNames(schedules: Schedule[] | undefined): Map<string, string> {
  return useMemo(() => new Map((schedules ?? []).map(({ uuid, name }) => [uuid, name])), [schedules]);
}
