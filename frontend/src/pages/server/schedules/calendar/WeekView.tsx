import classNames from 'classnames';
import { useEffect, useRef } from 'react';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { Formats } from './formats.ts';
import { CalendarDay, CalendarEntry, toDate } from './model.ts';
import RunChip, { OnSelect } from './RunChip.tsx';
import { DAY } from './zone.ts';

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const HOUR_WIDTH_REM = 4;
const MAX_IN_HOURS = 12;

interface WeekViewProps {
  days: CalendarDay[];
  today: number;
  currentHour: number;
  formats: Formats;
  onSelect: OnSelect;
  onOpenDay: (day: number) => void;
}

function groupByHour(entries: CalendarEntry[]) {
  const hours = new Map<number, { entry: CalendarEntry; runs: number[] }[]>();

  for (const entry of entries) {
    if (entry.count > MAX_IN_HOURS) continue;

    for (const run of entry.runs) {
      const hour = Math.floor((run % DAY) / 3600);
      const groups = hours.get(hour) ?? [];
      const group = groups.find((other) => other.entry === entry);

      if (group) group.runs.push(run);
      else groups.push({ entry, runs: [run] });
      hours.set(hour, groups);
    }
  }
  for (const groups of hours.values()) groups.sort((a, b) => a.runs[0] - b.runs[0]);

  return hours;
}

export default function WeekView({ days, today, currentHour, formats, onSelect, onOpenDay }: WeekViewProps) {
  const { t } = useTranslations();
  const scroller = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLDivElement>(null);

  const columns = days.map(({ day, entries }) => ({
    day,
    frequent: entries.filter((entry) => entry.count > MAX_IN_HOURS),
    hours: groupByHour(entries),
  }));
  const hasFrequent = columns.some(({ frequent }) => frequent.length > 0);
  const firstHour = Math.min(...columns.flatMap(({ hours }) => [...hours.keys()]));
  const firstDay = days[0].day;
  const firstUsedDay = days.find(({ entries }) => entries.length > 0)?.day;

  useEffect(() => {
    if (!scroller.current) return;

    const column = header.current?.querySelector<HTMLElement>(`[data-day="${firstUsedDay}"]`);
    if (column) scroller.current.scrollLeft = column.offsetLeft - HOUR_WIDTH_REM * 16;
    const row = scroller.current.querySelector<HTMLElement>(`[data-hour="${firstHour}"]`);
    if (row) scroller.current.scrollTop = row.offsetTop - (header.current?.offsetHeight ?? 0);
  }, [firstDay]);

  const grid = 'grid grid-cols-[4rem_repeat(7,minmax(8rem,1fr))]';
  const cell = 'min-w-0 border-l border-(--mantine-color-default-border) p-0.5';

  return (
    <div
      ref={scroller}
      className='relative h-full overflow-auto border border-(--mantine-color-default-border) bg-(--mantine-color-body)'
    >
      <div
        ref={header}
        className='sticky top-0 z-2 w-fit min-w-full border-b border-(--mantine-color-default-border) bg-(--mantine-color-body)'
      >
        <div className={grid}>
          <div className='sticky left-0 z-1 bg-(--mantine-color-body)' />
          {columns.map(({ day }) => (
            <div key={day} data-day={day} className={cell}>
              <button
                type='button'
                aria-label={formats.fullDate(day)}
                aria-current={day === today ? 'date' : undefined}
                className={classNames(
                  'w-full cursor-pointer rounded-sm px-2 py-1 text-center text-sm! hover:underline',
                  day === today && 'bg-(--mantine-primary-color-filled) font-semibold! text-white',
                  day < today && 'text-(--mantine-color-dimmed)',
                )}
                onClick={() => onOpenDay(day)}
              >
                {formats.weekday(day)} {toDate(day).getUTCDate()}
              </button>
            </div>
          ))}
        </div>
        {hasFrequent && (
          <div className={classNames(grid, 'border-t border-(--mantine-color-default-border)')}>
            <div className='sticky left-0 z-1 bg-(--mantine-color-body) px-1 py-1 text-xs text-(--mantine-color-dimmed)'>
              {t('pages.server.schedules.calendar.frequent', {})}
            </div>
            {columns.map(({ day, frequent }) => (
              <div key={day} className={classNames(cell, 'flex flex-col gap-0.5')}>
                {frequent.map((entry) => (
                  <RunChip
                    key={entry.source.schedule.uuid}
                    entry={entry}
                    label={t('pages.server.schedules.calendar.times', { count: entry.count })}
                    onSelect={onSelect}
                  />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>

      {HOURS.map((hour) => (
        <div
          key={hour}
          data-hour={hour}
          className={classNames(grid, 'min-h-7 w-fit min-w-full border-b border-(--mantine-color-default-border)')}
        >
          <div className='sticky left-0 z-1 bg-(--mantine-color-body) px-1 py-1 text-xs tabular-nums text-(--mantine-color-dimmed)'>
            {formats.hour(hour)}
          </div>
          {columns.map(({ day, hours }) => (
            <div
              key={day}
              className={classNames(
                cell,
                'flex flex-col gap-0.5',
                day === today && hour === currentHour && 'bg-(--mantine-primary-color-light)',
              )}
            >
              {hours.get(hour)?.map(({ entry, runs }) => (
                <RunChip
                  key={entry.source.schedule.uuid}
                  entry={entry}
                  label={
                    runs.length === 1
                      ? formats.time(runs[0])
                      : t('pages.server.schedules.calendar.times', { count: runs.length })
                  }
                  onSelect={onSelect}
                />
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
