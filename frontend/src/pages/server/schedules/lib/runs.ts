import { getCronOccurrence } from '@/lib/cron.ts';
import type { Schedule, TriggerOf } from '../types.ts';

export function nextRuns(trigger: TriggerOf<'cron'>, timezone: string, count: number, after = new Date()): Date[] {
  const runs: Date[] = [];
  let from = after;

  try {
    while (runs.length < count) {
      from = getCronOccurrence(trigger.schedule, timezone, from, 'next', trigger.weekInterval, trigger.weekAnchor);
      runs.push(from);
    }
  } catch {
    // an expression that never matches again simply has no further runs
  }

  return runs;
}

export function nextScheduleRun(schedule: Schedule, timezone: string, after?: Date): Date | null {
  if (!schedule.enabled) return null;

  const runs = schedule.triggers
    .flatMap((trigger) => (trigger.type === 'cron' ? nextRuns(trigger, timezone, 1, after) : []))
    .sort((a, b) => a.getTime() - b.getTime());

  return runs[0] ?? null;
}
