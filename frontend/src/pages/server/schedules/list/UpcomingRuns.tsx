import { useMemo, useState } from 'react';
import { NavLink } from 'react-router';
import FormattedTimestamp from '@/elements/time/FormattedTimestamp.tsx';
import Text from '@/elements/typography/Text.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';
import type { Schedule } from '../types.ts';
import { nextScheduleRun } from '../lib/runs.ts';
import { useServerTimezone } from '../lib/useServerTimezone.ts';
import { useRefreshAt } from './useRefreshAt.ts';

const MAX_RUNS = 4;

export default function UpcomingRuns({ schedules }: { schedules: Schedule[] }) {
  const { t } = useTranslations();
  const server = useServerStore((state) => state.server);
  const timezone = useServerTimezone();

  const [now, setNow] = useState(Date.now);

  const upcoming = useMemo(
    () =>
      schedules
        .flatMap((schedule) => {
          const run = nextScheduleRun(schedule, timezone);
          return run ? [{ schedule, run }] : [];
        })
        .sort((a, b) => a.run.getTime() - b.run.getTime())
        .slice(0, MAX_RUNS),
    [schedules, timezone, now],
  );
  useRefreshAt(upcoming[0]?.run, now, setNow);

  if (upcoming.length < 2) return null;

  return (
    <section className='mb-4' aria-label={t('pages.server.schedules.upcoming.title', {})}>
      <Text size='sm' fw={600} mb={4}>
        {t('pages.server.schedules.upcoming.title', {})}
      </Text>
      <ol className='grid gap-x-6 gap-y-2 sm:grid-cols-2 xl:grid-cols-4'>
        {upcoming.map(({ schedule, run }) => (
          <li key={schedule.uuid} className='min-w-0 border-l-2 border-(--mantine-primary-color-filled) pl-3'>
            <Text component='div' size='sm' fw={500}>
              <FormattedTimestamp timestamp={run} />
            </Text>
            <NavLink
              to={`/server/${server.uuidShort}/schedules/${schedule.uuid}`}
              className='block truncate text-sm text-(--mantine-color-dimmed) hover:underline'
            >
              {schedule.name}
            </NavLink>
          </li>
        ))}
      </ol>
    </section>
  );
}
