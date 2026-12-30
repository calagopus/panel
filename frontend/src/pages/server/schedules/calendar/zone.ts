export const DAY = 86_400;

export interface ZoneSegment {
  start: number;
  end: number;
  offset: number;
  previousOffset?: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function offsetAt(timezone: string, time: number): number {
  let formatter = formatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatters.set(timezone, formatter);
  }

  const parts: Record<string, number> = {};
  for (const { type, value } of formatter.formatToParts(time * 1000)) parts[type] = Number(value);

  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) / 1000 - time;
}

export function getZoneSegments(timezone: string, from: number, to: number): ZoneSegment[] {
  const segments: ZoneSegment[] = [{ start: from, end: to, offset: offsetAt(timezone, from) }];

  for (let time = from; time < to; time += DAY) {
    const next = Math.min(time + DAY, to);
    const last = segments[segments.length - 1];
    const offset = offsetAt(timezone, next);
    if (offset === last.offset) continue;

    let before = time;
    let after = next;
    while (after - before > 1) {
      const middle = Math.floor((before + after) / 2);
      if (offsetAt(timezone, middle) === last.offset) before = middle;
      else after = middle;
    }

    last.end = after;
    segments.push({ start: after, end: to, offset, previousOffset: last.offset });
  }

  return segments;
}

export function sliceSegments(segments: ZoneSegment[], from: number, to: number): ZoneSegment[] {
  return segments
    .filter((segment) => segment.start < to && segment.end > from)
    .map((segment) => ({ ...segment, start: Math.max(segment.start, from), end: Math.min(segment.end, to) }));
}

export function toWall(segments: ZoneSegment[], time: number): number {
  const segment = segments.find(({ end }) => time < end) ?? segments[segments.length - 1];
  return time + segment.offset;
}

export function fromWall(segments: ZoneSegment[], wall: number): number {
  for (const { start, end, offset } of segments) {
    const time = Math.max(start, wall - offset);
    if (time < end) return time;
  }

  return wall - segments[segments.length - 1].offset;
}
