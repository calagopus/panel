import { useMemo, useState } from 'react';
import Badge from '@/elements/data-display/Badge.tsx';
import FormattedTimestamp from '@/elements/time/FormattedTimestamp.tsx';
import Text from '@/elements/typography/Text.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';
import type { Schedule } from '../types.ts';
import { nextScheduleRun } from '../lib/runs.ts';
import { useServerTimezone } from '../lib/useServerTimezone.ts';
import { useRefreshAt } from './useRefreshAt.ts';

const lastRunFailed = ({ lastRun, lastFailure }: Schedule) => !!lastFailure && (!lastRun || lastFailure >= lastRun);

export default function ScheduleRunInfo({ schedule }: { schedule: Schedule }) {
  const { t, tReact } = useTranslations();
  const timezone = useServerTimezone();
  const running = useServerStore((state) => !!state.runningScheduleSteps.get(schedule.uuid));

  const [now, setNow] = useState(Date.now);
  const nextRun = useMemo(() => nextScheduleRun(schedule, timezone), [schedule, timezone, now]);
  useRefreshAt(nextRun, now, setNow);

  return (
    <div className='flex flex-wrap items-center gap-x-3 gap-y-1'>
      {running && (
        <Badge color='green' variant='light'>
          {t('pages.server.schedules.view.badge.running', {})}
        </Badge>
      )}
      {!running && lastRunFailed(schedule) && (
        <Badge color='red' variant='light'>
          {t('pages.server.schedules.list.lastRunFailed', {})}
        </Badge>
      )}
      {nextRun && (
        <Text component='span' size='sm' c='dimmed'>
          {tReact('pages.server.schedules.list.nextRun', {
            timestamp: <FormattedTimestamp timestamp={nextRun} />,
          })}
        </Text>
      )}
      <Text component='span' size='sm' c='dimmed'>
        {schedule.lastRun
          ? tReact('pages.server.schedules.list.lastRun', {
              timestamp: <FormattedTimestamp timestamp={schedule.lastRun} />,
            })
          : t('pages.server.schedules.list.neverRan', {})}
      </Text>
    </div>
  );
}
