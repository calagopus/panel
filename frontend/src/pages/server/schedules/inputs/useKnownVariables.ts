import { useMemo } from 'react';
import { useServerStore } from '@/stores/server.ts';
import { stepWrites, triggerWrites } from '../lib/variableAnalysis.ts';

export function useKnownVariables(): string[] {
  const schedule = useServerStore((state) => state.schedule);
  const steps = useServerStore((state) => state.scheduleSteps);

  return useMemo(() => {
    const writes = [...triggerWrites(schedule?.triggers ?? []), ...steps.flatMap((step) => stepWrites(step.action))];

    return [...new Set(writes.map((write) => write.variable).filter(Boolean))];
  }, [schedule?.triggers, steps]);
}
