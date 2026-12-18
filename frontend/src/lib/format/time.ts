import { getTranslations } from '@/providers/TranslationProvider.tsx';

let relativeTimeLanguage = '';
let relativeTimeFormatter: Intl.RelativeTimeFormat | null = null;

function getRelativeTimeFormatter(): Intl.RelativeTimeFormat {
  const language = getTranslations().language;
  if (!relativeTimeFormatter || relativeTimeLanguage !== language) {
    relativeTimeLanguage = language;
    relativeTimeFormatter = new Intl.RelativeTimeFormat(language, { numeric: 'auto' });
  }

  return relativeTimeFormatter;
}

export function formatNanoseconds(nanoseconds: number, decimals = 2): string {
  const [value, unit]: [number, string] =
    nanoseconds < 1_000
      ? [nanoseconds, 'nanosecond']
      : nanoseconds < 1_000_000
        ? [nanoseconds / 1_000, 'microsecond']
        : nanoseconds < 1_000_000_000
          ? [nanoseconds / 1_000_000, 'millisecond']
          : [nanoseconds / 1_000_000_000, 'second'];

  const fractionDigits = unit === 'nanosecond' ? 0 : decimals;

  return new Intl.NumberFormat(getTranslations().language, {
    style: 'unit',
    unit,
    unitDisplay: 'short',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

function millisecondsDuration(uptime: number, short: boolean, withSeconds: boolean) {
  const uptimeSeconds = Math.floor(uptime / 1000);

  const days = Math.floor(uptimeSeconds / 86400);
  const hours = Math.floor((uptimeSeconds % 86400) / 3600);
  const minutes = Math.floor((uptimeSeconds % 3600) / 60);
  const seconds = Math.floor(uptimeSeconds % 60);

  const style = short ? 'narrow' : 'long';

  if (withSeconds && uptimeSeconds === 0 && uptime >= 1) {
    return {
      formatter: new Intl.DurationFormat(getTranslations().language, { style }),
      duration: { milliseconds: Math.floor(uptime) },
    };
  }

  return {
    formatter: new Intl.DurationFormat(getTranslations().language, {
      style,
      secondsDisplay: withSeconds ? 'always' : 'auto',
      minutesDisplay: withSeconds ? 'auto' : 'always',
    }),
    duration: withSeconds ? { days, hours, minutes, seconds } : { days, hours, minutes },
  };
}

export function formatMilliseconds(uptime: number, short = true, withSeconds = true) {
  const { formatter, duration } = millisecondsDuration(uptime, short, withSeconds);

  return formatter.format(duration);
}

export function formatMillisecondsToParts(uptime: number, short = true, withSeconds = true) {
  const { formatter, duration } = millisecondsDuration(uptime, short, withSeconds);

  return formatter.formatToParts(duration);
}

export function formatSeconds(seconds: number) {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  return new Intl.DurationFormat(getTranslations().language, { style: 'long' }).format({
    days,
    hours,
    minutes,
    seconds: seconds < 60 ? seconds : 0,
  });
}

export function formatDateTime(timestamp: string | number | Date, precise?: boolean, short = true) {
  return new Date(timestamp).toLocaleString(getTranslations().language, {
    year: 'numeric',
    month: short ? 'short' : 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: precise ? 'numeric' : undefined,
    timeZoneName: !short ? 'short' : undefined,
  });
}

export function formatDateTimeAsTimezone(
  timestamp: string | number | Date,
  timezone: string,
  precise?: boolean,
  short = true,
) {
  return new Date(timestamp).toLocaleString(getTranslations().language, {
    year: 'numeric',
    month: short ? 'short' : 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: precise ? 'numeric' : undefined,
    timeZone: timezone,
    timeZoneName: !short ? 'short' : undefined,
  });
}

export function formatRelativeSeconds(seconds: number): string {
  return new Intl.RelativeTimeFormat(getTranslations().language, { numeric: 'auto', style: 'narrow' }).format(
    seconds,
    'second',
  );
}

export function formatTimestamp(timestamp: string | number | Date) {
  const now = new Date();
  const target = new Date(timestamp);

  const diffMs = target.getTime() - now.getTime();
  const diffSeconds = Math.round(diffMs / 1000);

  const absSeconds = Math.abs(diffSeconds);
  const diffMinutes = Math.round(diffSeconds / 60);
  const diffHours = Math.round(diffMinutes / 60);
  const diffDays = Math.round(diffHours / 24);

  if (Math.abs(diffDays) >= 7) {
    return formatDateTime(timestamp);
  }

  const rtf = getRelativeTimeFormatter();

  if (absSeconds < 60) {
    return rtf.format(diffSeconds, 'second');
  }

  if (Math.abs(diffMinutes) < 60) {
    return rtf.format(diffMinutes, 'minute');
  }

  if (Math.abs(diffHours) < 24) {
    return rtf.format(diffHours, 'hour');
  }

  return rtf.format(diffDays, 'day');
}
