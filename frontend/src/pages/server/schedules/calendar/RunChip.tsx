import { faFilter } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import classNames from 'classnames';
import type { CalendarEntry } from './model.ts';

export type OnSelect = (entry: CalendarEntry, target: HTMLElement) => void;

interface RunChipProps {
  entry: CalendarEntry;
  label: string;
  onSelect: OnSelect;
}

export default function RunChip({ entry, label, onSelect }: RunChipProps) {
  const { schedule, color } = entry.source;

  return (
    <button
      type='button'
      title={`${label} ${schedule.name}`}
      className={classNames(
        'flex w-full min-w-0 shrink-0 cursor-pointer flex-wrap items-center gap-x-1 lg:flex-nowrap rounded-sm border-l-3 px-1.5 py-0.5 text-left text-xs! hover:brightness-125',
        !schedule.enabled && 'border-dashed opacity-60',
      )}
      style={{
        borderColor: `var(--mantine-color-${color}-filled)`,
        background: `var(--mantine-color-${color}-light)`,
      }}
      onClick={(e) => onSelect(entry, e.currentTarget)}
    >
      <span className='shrink-0 font-semibold tabular-nums'>{label}</span>
      <span className='min-w-0 truncate max-lg:order-1 max-lg:w-full'>{schedule.name}</span>
      {schedule.condition.type !== 'none' && (
        <FontAwesomeIcon icon={faFilter} className='ml-auto shrink-0 text-[0.6rem] opacity-60' />
      )}
    </button>
  );
}
