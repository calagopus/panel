import { CronExpressionParser } from 'cron-parser';
import { DAY, type ZoneSegment } from './zone.ts';

const DEFAULT_WEEK_ANCHOR = '1970-01-05';

export interface CompiledCron {
  hours: number[];
  minutes: number[];
  seconds: number[];
  fixed: boolean;
  runsOnDay: (day: number) => boolean;
}

export function compileCron(schedule: string, weekInterval: number, weekAnchor?: string | null): CompiledCron | null {
  try {
    const { second, minute, hour, dayOfMonth, month, dayOfWeek } = CronExpressionParser.parse(schedule).fields;

    const months = new Set<number>(month.values);
    const monthDays = new Set<number | string>(dayOfMonth.values);
    // both 0 and 7 are Sunday
    const weekdays = new Set(dayOfWeek.values.filter((value) => typeof value === 'number').map((value) => value % 7));
    const lastWeekdays = new Set(
      dayOfWeek.values.filter((value) => typeof value === 'string').map((value) => Number.parseInt(value, 10) % 7),
    );
    const nth = dayOfWeek.nthDay;
    const anchor = Date.parse(weekAnchor || DEFAULT_WEEK_ANCHOR) / 1000 / DAY;

    const time = schedule.trim().split(/\s+/).slice(0, -3);

    return {
      hours: [...hour.values],
      minutes: [...minute.values],
      seconds: [...second.values],
      fixed:
        !/[*/?]/.test(time.join(' ')) &&
        hour.values.length === 1 &&
        minute.values.length === 1 &&
        second.values.length === 1,
      runsOnDay: (day) => {
        if (weekInterval > 1) {
          const week = Math.floor((day - anchor) / 7);
          if (week % weekInterval !== 0) return false;
        }

        const date = new Date(day * DAY * 1000);
        if (!months.has(date.getUTCMonth() + 1)) return false;

        const dayInMonth = date.getUTCDate();
        const weekday = date.getUTCDay();
        const daysInMonth = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();

        const matchesMonthDay = monthDays.has(dayInMonth) || (monthDays.has('L') && dayInMonth === daysInMonth);
        const matchesWeekday =
          (weekdays.has(weekday) && (!nth || Math.ceil(dayInMonth / 7) === nth)) ||
          (lastWeekdays.has(weekday) && dayInMonth > daysInMonth - 7);

        return dayOfMonth.isWildcard || dayOfWeek.isWildcard
          ? matchesMonthDay && matchesWeekday
          : matchesMonthDay || matchesWeekday;
      },
    };
  } catch {
    return null;
  }
}

function countBefore({ hours, minutes, seconds }: CompiledCron, time: number): number {
  const below = (values: number[], limit: number) =>
    values.reduce((count, value) => count + (value < limit ? 1 : 0), 0);

  const hour = Math.floor(time / 3600);
  const minute = Math.floor((time % 3600) / 60);

  let count = below(hours, hour) * minutes.length * seconds.length;
  if (hours.includes(hour)) {
    count += below(minutes, minute) * seconds.length;
    if (minutes.includes(minute)) count += below(seconds, time % 60);
  }

  return count;
}

function* matchingDays(cron: CompiledCron, { start, end, offset }: ZoneSegment) {
  const from = start + offset;
  const to = end + offset;

  for (let day = Math.floor(from / DAY); day * DAY < to; day++) {
    if (cron.runsOnDay(day)) {
      yield { day, from: Math.max(from - day * DAY, 0), to: Math.min(to - day * DAY, DAY) };
    }
  }
}

function* fixedRuns(cron: CompiledCron, segment: ZoneSegment, transitionAt: number | null) {
  const { start, offset, previousOffset } = segment;
  const time = cron.hours[0] * 3600 + cron.minutes[0] * 60 + cron.seconds[0];

  if (transitionAt === start && previousOffset !== undefined && offset > previousOffset) {
    const skippedFrom = start + previousOffset;
    const day = Math.floor(skippedFrom / DAY);
    const wall = day * DAY + time;

    if (cron.runsOnDay(day) && wall >= skippedFrom && wall < start + offset) yield start;
  }

  for (const { day, from, to } of matchingDays(cron, segment)) {
    if (time < from || time >= to) continue;

    const wall = day * DAY + time;
    const repeated = transitionAt !== null && previousOffset !== undefined && wall < transitionAt + previousOffset;
    if (!repeated) yield wall - offset;
  }
}

const transitionOf = (all: ZoneSegment[], segment: ZoneSegment) =>
  segment.previousOffset === undefined
    ? null
    : (all.find((other) => other.start <= segment.start && other.end >= segment.end)?.start ?? null);

export function countRuns(cron: CompiledCron, segments: ZoneSegment[], all: ZoneSegment[]): number {
  let count = 0;

  for (const segment of segments) {
    if (cron.fixed) {
      count += [...fixedRuns(cron, segment, transitionOf(all, segment))].length;
      continue;
    }
    for (const { from, to } of matchingDays(cron, segment)) count += countBefore(cron, to) - countBefore(cron, from);
  }

  return count;
}

export function listRuns(cron: CompiledCron, segments: ZoneSegment[], all: ZoneSegment[], limit: number): number[] {
  const runs: number[] = [];

  for (const segment of segments) {
    if (cron.fixed) {
      for (const run of fixedRuns(cron, segment, transitionOf(all, segment))) {
        if (runs.length >= limit) return runs;
        runs.push(run);
      }
      continue;
    }

    for (const { day, from, to } of matchingDays(cron, segment)) {
      for (const hour of cron.hours) {
        if ((hour + 1) * 3600 <= from) continue;
        if (hour * 3600 >= to) break;

        for (const minute of cron.minutes) {
          const base = hour * 3600 + minute * 60;
          if (base + 60 <= from) continue;
          if (base >= to) break;

          for (const second of cron.seconds) {
            const time = base + second;
            if (time < from) continue;
            if (time >= to) break;
            if (runs.length >= limit) return runs;

            runs.push(day * DAY + time - segment.offset);
          }
        }
      }
    }
  }

  return runs;
}
