import classNames from 'classnames';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { Formats } from './formats.ts';
import { CalendarDay, toDate } from './model.ts';
import RunChip, { OnSelect } from './RunChip.tsx';

const MAX_CHIPS = 4;
const MAX_SEPARATE = 2;

interface MonthViewProps {
  days: CalendarDay[];
  current: number;
  today: number;
  formats: Formats;
  compact: boolean;
  onSelect: OnSelect;
  onOpenDay: (day: number) => void;
}

export default function MonthView({ days, current, today, formats, compact, onSelect, onOpenDay }: MonthViewProps) {
  const { t } = useTranslations();
  const month = toDate(current).getUTCMonth();

  return (
    <div className='flex h-full min-h-0 flex-col'>
      <div className='grid grid-cols-7' aria-hidden>
        {days.slice(0, 7).map(({ day }) => (
          <div key={day} className='truncate px-2 py-1 text-xs font-semibold text-(--mantine-color-dimmed)'>
            {formats.weekday(day)}
          </div>
        ))}
      </div>
      <div className='grid min-h-0 flex-1 auto-rows-[minmax(min-content,1fr)] grid-cols-7 gap-px overflow-y-auto border border-(--mantine-color-default-border) bg-(--mantine-color-default-border)'>
        {days.map(({ day, entries }) => {
          const chips = entries.flatMap((entry) =>
            entry.count <= MAX_SEPARATE
              ? entry.runs.map((run) => ({ entry, time: run, label: formats.time(run) }))
              : [
                  {
                    entry,
                    time: entry.runs[0],
                    label: t('pages.server.schedules.calendar.times', { count: entry.count }),
                  },
                ],
          );
          chips.sort((a, b) => a.time - b.time);
          const shown = chips.length > MAX_CHIPS ? chips.slice(0, MAX_CHIPS - 1) : chips;

          return (
            <div
              key={day}
              className={classNames(
                'relative flex min-h-16 min-w-0 flex-col gap-0.5 bg-(--mantine-color-body) p-1',
                (day < today || toDate(day).getUTCMonth() !== month) && 'text-(--mantine-color-dimmed)',
              )}
            >
              <button
                type='button'
                aria-label={formats.fullDate(day)}
                aria-current={day === today ? 'date' : undefined}
                className={classNames(
                  'h-6 min-w-6 cursor-pointer self-start rounded-full px-1 text-center text-xs! leading-6! hover:underline',
                  day === today && 'bg-(--mantine-primary-color-filled) font-semibold! text-white',
                  compact && "after:absolute after:inset-0 after:content-['']",
                )}
                onClick={() => onOpenDay(day)}
              >
                {toDate(day).getUTCDate()}
              </button>

              {compact ? (
                <div className='flex flex-wrap gap-1 px-1'>
                  {entries.map(({ source }) => (
                    <span
                      key={source.schedule.uuid}
                      title={source.schedule.name}
                      className={classNames('size-2 rounded-full', !source.schedule.enabled && 'opacity-50')}
                      style={{ background: `var(--mantine-color-${source.color}-filled)` }}
                    />
                  ))}
                </div>
              ) : (
                <>
                  {shown.map(({ entry, time, label }) => (
                    <RunChip
                      key={`${entry.source.schedule.uuid} ${time}`}
                      entry={entry}
                      label={label}
                      onSelect={onSelect}
                    />
                  ))}
                  {chips.length > shown.length && (
                    <button
                      type='button'
                      className='cursor-pointer px-1.5 text-left text-xs! text-(--mantine-color-dimmed) hover:underline'
                      onClick={() => onOpenDay(day)}
                    >
                      {t('common.moreItems', { count: chips.length - shown.length })}
                    </button>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
