import { faArrowRight, faFilter } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { NavLink } from 'react-router';
import Badge from '@/elements/data-display/Badge.tsx';
import Text from '@/elements/typography/Text.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';
import type { Formats } from './formats.ts';
import type { CalendarEntry } from './model.ts';
import { describeCondition, describeTrigger } from '../lib/describe.ts';

const MAX_TIMES = 12;

export default function RunDetails({ entry, formats }: { entry: CalendarEntry; formats: Formats }) {
  const { t } = useTranslations();
  const server = useServerStore((state) => state.server);
  const { schedule } = entry.source;
  const times = entry.runs.slice(0, MAX_TIMES);

  return (
    <div className='flex flex-col gap-2'>
      <div>
        <div className='flex items-start justify-between gap-2'>
          <Text fw={600} className='wrap-anywhere'>
            {schedule.name}
          </Text>
          {!schedule.enabled && (
            <Badge color='gray' variant='light' className='shrink-0'>
              {t('common.badge.disabled', {})}
            </Badge>
          )}
        </div>
        {schedule.triggers.map(
          (trigger, index) =>
            trigger.type === 'cron' && (
              <Text key={index} size='sm' c='dimmed'>
                {describeTrigger(trigger)}
              </Text>
            ),
        )}
      </div>

      <div>
        <Text size='sm' fw={500}>
          {formats.fullDate(entry.day)}
        </Text>
        <Text size='sm' className='tabular-nums'>
          {times.map(formats.time).join(', ')}
          {entry.count > times.length && ` ${t('common.moreItems', { count: entry.count - times.length })}`}
        </Text>
      </div>

      {schedule.condition.type !== 'none' && (
        <Text size='sm' className='wrap-anywhere'>
          <FontAwesomeIcon icon={faFilter} size='sm' className='mr-1.5' />
          {t('pages.server.schedules.calendar.onlyIf', { condition: describeCondition(schedule.condition) })}
        </Text>
      )}

      <NavLink
        to={`/server/${server.uuidShort}/schedules/${schedule.uuid}`}
        className='self-start text-sm font-medium text-(--mantine-primary-color-light-color) hover:underline'
      >
        {t('pages.server.schedules.calendar.open', {})}
        <FontAwesomeIcon icon={faArrowRight} size='sm' className='ml-1.5' />
      </NavLink>
    </div>
  );
}
