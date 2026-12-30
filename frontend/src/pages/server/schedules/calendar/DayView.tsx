import classNames from 'classnames';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { Formats } from './formats.ts';
import type { OnSelect } from './RunChip.tsx';
import { CalendarDay, CalendarEntry } from './model.ts';
import { DAY } from './zone.ts';

const AXIS_HOURS = [0, 3, 6, 9, 12, 15, 18, 21];

interface DayViewProps {
  day: CalendarDay;
  progress: number | null;
  formats: Formats;
  getDensity: (entry: CalendarEntry) => [start: number, end: number][];
  onSelect: OnSelect;
}

export default function DayView({ day, progress, formats, getDensity, onSelect }: DayViewProps) {
  const { t } = useTranslations();
  const grid = 'grid grid-cols-[minmax(7rem,14rem)_minmax(0,1fr)] gap-x-3';

  return (
    <div className='h-full overflow-y-auto border border-(--mantine-color-default-border) bg-(--mantine-color-body) pr-3'>
      <div
        className={classNames(
          grid,
          'sticky top-0 z-1 border-b border-(--mantine-color-default-border) bg-(--mantine-color-body)',
        )}
      >
        <div />
        <div className='relative h-7' aria-hidden>
          {AXIS_HOURS.map((hour) => (
            <span
              key={hour}
              className={classNames(
                'absolute top-1.5 text-xs whitespace-nowrap tabular-nums text-(--mantine-color-dimmed)',
                hour % 6 !== 0 && 'hidden md:inline',
              )}
              style={{ left: `${(hour / 24) * 100}%` }}
            >
              {formats.hour(hour)}
            </span>
          ))}
        </div>
      </div>

      {day.entries.map((entry) => {
        const { schedule, color } = entry.source;
        const listed = entry.count === entry.runs.length;
        const label =
          listed && entry.count <= 2
            ? entry.runs.map(formats.time).join(', ')
            : t('pages.server.schedules.calendar.times', { count: entry.count });

        return (
          <button
            key={schedule.uuid}
            type='button'
            className={classNames(
              grid,
              'w-full cursor-pointer items-stretch border-b border-(--mantine-color-default-border) text-left hover:bg-(--mantine-color-default-hover)',
              !schedule.enabled && 'opacity-60',
            )}
            onClick={(e) => onSelect(entry, e.currentTarget)}
          >
            <span className='min-w-0 px-2 py-2'>
              <span className='block truncate text-sm font-medium'>{schedule.name}</span>
              <span className='block truncate text-xs tabular-nums text-(--mantine-color-dimmed)'>{label}</span>
            </span>
            <span className='relative block' aria-hidden>
              {AXIS_HOURS.map((hour) => (
                <span
                  key={hour}
                  className='absolute inset-y-0 w-px bg-(--mantine-color-default-border)'
                  style={{ left: `${(hour / 24) * 100}%` }}
                />
              ))}
              {progress !== null && (
                <span
                  className='absolute inset-y-0 w-px bg-(--mantine-color-red-filled)'
                  style={{ left: `${progress * 100}%` }}
                />
              )}
              {listed
                ? entry.runs.map((run, index) => (
                    <span
                      key={index}
                      className='absolute inset-y-2 w-1 -translate-x-1/2 rounded-full'
                      style={{
                        left: `${((run % DAY) / DAY) * 100}%`,
                        background: `var(--mantine-color-${color}-filled)`,
                      }}
                    />
                  ))
                : getDensity(entry).map(([start, end]) => (
                    <span
                      key={start}
                      className='absolute inset-y-3 rounded-sm'
                      style={{
                        left: `${start * 100}%`,
                        width: `${(end - start) * 100}%`,
                        background: `var(--mantine-color-${color}-filled)`,
                      }}
                    />
                  ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}
