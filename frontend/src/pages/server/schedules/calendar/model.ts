import type { Schedule } from '../types.ts';
import { CompiledCron, compileCron, countRuns, listRuns } from './occurrences.ts';
import { DAY, fromWall, getZoneSegments, sliceSegments, toWall } from './zone.ts';

const MAX_LISTED_RUNS = 48;
const MAX_COMPARED_RUNS = 2000;
const DENSITY_STEP = 900;

const COLORS = ['blue', 'orange', 'teal', 'pink', 'yellow', 'violet', 'green', 'red'];

export const calendarViews = ['month', 'week', 'day'] as const;
export type CalendarView = (typeof calendarViews)[number];

export interface CalendarSchedule {
  schedule: Schedule;
  color: string;
  crons: CompiledCron[];
}

export interface CalendarEntry {
  source: CalendarSchedule;
  day: number;
  count: number;
  runs: number[];
}

export interface CalendarDay {
  day: number;
  entries: CalendarEntry[];
}

export function getCalendarSchedules(schedules: Schedule[]): CalendarSchedule[] {
  return schedules
    .map((schedule) => ({
      schedule,
      crons: schedule.triggers.flatMap((trigger) => {
        const cron =
          trigger.type === 'cron' ? compileCron(trigger.schedule, trigger.weekInterval, trigger.weekAnchor) : null;
        return cron ? [cron] : [];
      }),
    }))
    .filter(({ crons }) => crons.length > 0)
    .map((source, index) => ({ ...source, color: COLORS[index % COLORS.length] }));
}

export const toDate = (day: number) => new Date(day * DAY * 1000);
const dayOf = (year: number, month: number, date: number) => Date.UTC(year, month, date) / 1000 / DAY;

export function getToday(timezone: string, now: number): number {
  return Math.floor(toWall(getZoneSegments(timezone, now, now + 1), now) / DAY);
}

const startOfWeek = (day: number, firstWeekday: number) => day - ((toDate(day).getUTCDay() - firstWeekday + 7) % 7);

export function getRange(view: CalendarView, day: number, firstWeekday: number): [number, number] {
  if (view === 'day') return [day, day + 1];
  if (view === 'week') {
    const start = startOfWeek(day, firstWeekday);
    return [start, start + 7];
  }

  const date = toDate(day);
  const first = dayOf(date.getUTCFullYear(), date.getUTCMonth(), 1);
  const last = dayOf(date.getUTCFullYear(), date.getUTCMonth() + 1, 0);

  return [startOfWeek(first, firstWeekday), startOfWeek(last, firstWeekday) + 7];
}

export function moveBy(view: CalendarView, day: number, amount: number): number {
  if (view === 'day') return day + amount;
  if (view === 'week') return day + amount * 7;

  const date = toDate(day);
  return dayOf(date.getUTCFullYear(), date.getUTCMonth() + amount, 1);
}

interface Zones {
  server: string;
  display: string;
}

function getSegments({ server, display }: Zones, first: number, end: number) {
  const from = (first - 2) * DAY;
  const to = (end + 2) * DAY;
  const serverSegments = getZoneSegments(server, from, to);

  return {
    server: serverSegments,
    display: server === display ? serverSegments : getZoneSegments(display, from, to),
  };
}

export function getCalendarDays(
  sources: CalendarSchedule[],
  zones: Zones,
  [first, end]: [number, number],
  now: number,
): CalendarDay[] {
  const segments = getSegments(zones, first, end);

  return Array.from({ length: end - first }, (_, index) => {
    const day = first + index;
    const from = Math.max(fromWall(segments.display, day * DAY), now + 1);
    const to = fromWall(segments.display, (day + 1) * DAY);
    if (from >= to) return { day, entries: [] };

    const slice = sliceSegments(segments.server, from, to);

    const entries = sources.flatMap((source): CalendarEntry[] => {
      const total = source.crons.reduce((sum, cron) => sum + countRuns(cron, slice, segments.server), 0);
      if (total === 0) return [];

      const limit = source.crons.length > 1 && total <= MAX_COMPARED_RUNS ? MAX_COMPARED_RUNS : MAX_LISTED_RUNS;
      const times = source.crons.flatMap((cron) => listRuns(cron, slice, segments.server, limit)).sort((a, b) => a - b);
      const runs = [...new Set(times)];

      return [
        {
          source,
          day,
          count: total <= limit ? runs.length : total,
          runs: runs.slice(0, MAX_LISTED_RUNS).map((run) => toWall(segments.display, run)),
        },
      ];
    });

    return { day, entries: entries.sort((a, b) => a.runs[0] - b.runs[0]) };
  });
}

export function getDensity({ source, day }: CalendarEntry, zones: Zones, now: number): [start: number, end: number][] {
  const segments = getSegments(zones, day, day + 1);
  const from = Math.max(fromWall(segments.display, day * DAY), now + 1);
  const to = fromWall(segments.display, (day + 1) * DAY);
  const blocks: [number, number][] = [];

  for (let start = from - (from % DENSITY_STEP); start < to; start += DENSITY_STEP) {
    const slice = sliceSegments(segments.server, Math.max(start, from), Math.min(start + DENSITY_STEP, to));
    if (!source.crons.some((cron) => countRuns(cron, slice, segments.server) > 0)) continue;

    const position = (toWall(segments.display, Math.max(start, from)) - day * DAY) / DAY;
    const last = blocks[blocks.length - 1];
    const next = Math.min(position + DENSITY_STEP / DAY, 1);

    if (last && Math.abs(last[1] - position) < 1e-9) last[1] = next;
    else blocks.push([position, next]);
  }

  return blocks;
}
