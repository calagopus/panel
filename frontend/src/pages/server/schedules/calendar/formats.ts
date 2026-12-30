import { DAY } from './zone.ts';

export function getFormats(language: string) {
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' });

  const time = format({ hour: 'numeric', minute: '2-digit' });
  const preciseTime = format({ hour: 'numeric', minute: '2-digit', second: '2-digit' });
  const hour = format({ hour: 'numeric' });
  const weekday = format({ weekday: 'short' });
  const month = format({ month: 'long', year: 'numeric' });
  const date = format({ day: 'numeric', month: 'short', year: 'numeric' });
  const fullDate = format({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const ofDay = (day: number) => day * DAY * 1000;

  return {
    time: (seconds: number) => (seconds % 60 === 0 ? time : preciseTime).format(seconds * 1000),
    hour: (value: number) => hour.format(value * 3600 * 1000),
    weekday: (day: number) => weekday.format(ofDay(day)),
    month: (day: number) => month.format(ofDay(day)),
    fullDate: (day: number) => fullDate.format(ofDay(day)),
    dates: (first: number, last: number) => date.formatRange(ofDay(first), ofDay(last)),
  };
}

export type Formats = ReturnType<typeof getFormats>;
