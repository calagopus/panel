import classNames from 'classnames';
import Switch from '@/elements/input/Switch.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { CalendarSchedule } from './model.ts';

interface CalendarLegendProps {
  sources: CalendarSchedule[];
  visible: ReadonlySet<string>;
  hasDisabled: boolean;
  showDisabled: boolean;
  onToggle: (uuid: string) => void;
  onShowDisabledChange: (showDisabled: boolean) => void;
}

export default function CalendarLegend({
  sources,
  visible,
  hasDisabled,
  showDisabled,
  onToggle,
  onShowDisabledChange,
}: CalendarLegendProps) {
  const { t } = useTranslations();
  if (sources.length === 0 && !hasDisabled) return null;

  return (
    <div className='flex flex-wrap items-center gap-2'>
      {sources.map(({ schedule, color }) => (
        <button
          type='button'
          key={schedule.uuid}
          aria-pressed={visible.has(schedule.uuid)}
          className={classNames(
            'flex max-w-60 cursor-pointer items-center gap-1.5 rounded-full border border-(--mantine-color-default-border) px-2.5 py-0.5 text-xs! hover:bg-(--mantine-color-default-hover)',
            !visible.has(schedule.uuid) && 'line-through opacity-50',
          )}
          onClick={() => onToggle(schedule.uuid)}
        >
          <span
            className='size-2 shrink-0 rounded-full'
            style={{ background: `var(--mantine-color-${color}-filled)` }}
          />
          <span className='truncate'>{schedule.name}</span>
        </button>
      ))}
      {hasDisabled && (
        <Switch
          className='ml-auto'
          size='xs'
          label={t('pages.server.schedules.calendar.showDisabled', {})}
          checked={showDisabled}
          onChange={(e) => onShowDisabledChange(e.currentTarget.checked)}
        />
      )}
    </div>
  );
}
