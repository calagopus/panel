import { useState } from 'react';
import CronInput from '@/elements/input/CronInput.tsx';
import NumberInput from '@/elements/input/NumberInput.tsx';
import Select from '@/elements/input/Select.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import TimeInput from '@/elements/input/TimeInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Text from '@/elements/typography/Text.tsx';
import {
  CRON_WEEKDAYS,
  getLocalizedCronWeekdays,
  parseSimpleSchedule,
  SimpleSchedule,
  simpleScheduleToCron,
} from '@/lib/cron.ts';
import { formatDateTimeAsTimezone } from '@/lib/format/time.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { TriggerOf } from '../types.ts';
import { nextRuns } from '../lib/runs.ts';
import { useServerTimezone } from '../lib/useServerTimezone.ts';
import { FieldErrors } from '../lib/validation.ts';

type CronTrigger = TriggerOf<'cron'>;
type Frequency = SimpleSchedule['frequency'];

const frequencies: Frequency[] = ['everyMinutes', 'everyHours', 'daily', 'weekly', 'monthly'];

function withFrequency(frequency: Frequency, previous: SimpleSchedule | null): SimpleSchedule {
  const time =
    previous && 'hour' in previous ? { hour: previous.hour, minute: previous.minute } : { hour: 0, minute: 0 };

  switch (frequency) {
    case 'everyMinutes':
      return { frequency, interval: 5 };
    case 'everyHours':
      return { frequency, interval: 1 };
    case 'daily':
      return { frequency, ...time };
    case 'weekly':
      return { frequency, weekday: 'MON', ...time };
    case 'monthly':
      return { frequency, day: 1, ...time };
  }
}

const pad = (value: number) => value.toString().padStart(2, '0');

interface CronBuilderProps {
  value: CronTrigger;
  onChange: (value: CronTrigger) => void;
  errors: FieldErrors;
}

export default function CronBuilder({ value, onChange, errors }: CronBuilderProps) {
  const { t, language } = useTranslations();
  const timezone = useServerTimezone();

  const parsed = parseSimpleSchedule(value.schedule);
  const [custom, setCustom] = useState(parsed === null);
  const simple = custom ? null : parsed;
  const [hasInterval, setHasInterval] = useState(value.weekInterval > 1);

  const setSimple = (next: SimpleSchedule) => onChange({ ...value, schedule: simpleScheduleToCron(next) });

  const setFrequency = (frequency: Frequency) => {
    setHasInterval(false);
    onChange({
      ...value,
      schedule: simpleScheduleToCron(withFrequency(frequency, parsed)),
      ...(frequency === 'weekly' ? {} : { weekInterval: 1, weekAnchor: null }),
    });
  };

  const setWeekInterval = (weekInterval: number) =>
    onChange({
      ...value,
      weekInterval,
      weekAnchor:
        weekInterval === 1
          ? null
          : (value.weekAnchor ?? new Intl.DateTimeFormat('en-CA', { timeZone: timezone }).format(new Date())),
    });

  const runs = nextRuns(value, timezone, 3);

  return (
    <Stack gap='sm'>
      <Select
        withAsterisk
        label={t('pages.server.schedules.triggers.cron.form.frequency', {})}
        data={[
          ...frequencies.map((frequency) => ({
            value: frequency,
            label: t(`pages.server.schedules.triggers.cron.frequency.${frequency}`, {}),
          })),
          { value: 'custom', label: t('pages.server.schedules.cron.custom', {}) },
        ]}
        value={simple?.frequency ?? 'custom'}
        onChange={(frequency) => {
          if (!frequency) return;
          setCustom(frequency === 'custom');
          if (frequency !== 'custom') setFrequency(frequency as Frequency);
        }}
      />

      {simple === null && (
        <CronInput
          required
          label={t('pages.server.schedules.triggers.cron.form.cronSchedule', {})}
          timezone={timezone}
          value={value.schedule}
          error={errors('schedule')}
          onChange={(schedule) => onChange({ ...value, schedule })}
        />
      )}

      {(simple?.frequency === 'everyMinutes' || simple?.frequency === 'everyHours') && (
        <NumberInput
          withAsterisk
          label={
            simple.frequency === 'everyMinutes'
              ? t('pages.server.schedules.triggers.cron.form.intervalMinutes', {})
              : t('pages.server.schedules.triggers.cron.form.intervalHours', {})
          }
          min={1}
          max={simple.frequency === 'everyMinutes' ? 59 : 23}
          clampBehavior='strict'
          allowDecimal={false}
          restoreOnEmptyBlur
          value={simple.interval}
          onChange={(interval) => Number(interval) >= 1 && setSimple({ ...simple, interval: Number(interval) })}
        />
      )}

      {simple?.frequency === 'weekly' && (
        <Select
          withAsterisk
          label={t('pages.server.schedules.triggers.cron.form.weekday', {})}
          data={getLocalizedCronWeekdays(language)}
          value={simple.weekday}
          onChange={(weekday) =>
            weekday && setSimple({ ...simple, weekday: weekday as (typeof CRON_WEEKDAYS)[number] })
          }
        />
      )}

      {simple?.frequency === 'monthly' && (
        <NumberInput
          withAsterisk
          label={t('pages.server.schedules.triggers.cron.form.dayOfMonth', {})}
          min={1}
          max={31}
          clampBehavior='strict'
          allowDecimal={false}
          restoreOnEmptyBlur
          value={simple.day}
          onChange={(day) => Number(day) >= 1 && setSimple({ ...simple, day: Number(day) })}
        />
      )}

      {simple && 'hour' in simple && (
        <TimeInput
          withAsterisk
          label={t('pages.server.schedules.triggers.cron.form.time', {})}
          value={`${pad(simple.hour)}:${pad(simple.minute)}`}
          onChange={(e) => {
            const [hour, minute] = e.currentTarget.value.split(':').map(Number);
            if (Number.isInteger(hour) && Number.isInteger(minute)) setSimple({ ...simple, hour, minute });
          }}
        />
      )}

      {(simple === null || simple.frequency === 'weekly' || hasInterval) && (
        <NumberInput
          label={t('pages.server.schedules.triggers.cron.form.weekInterval', {})}
          min={1}
          max={52}
          clampBehavior='strict'
          allowDecimal={false}
          restoreOnEmptyBlur
          value={value.weekInterval}
          error={errors('weekInterval')}
          onChange={(interval) => Number(interval) >= 1 && setWeekInterval(Number(interval))}
        />
      )}

      {value.weekInterval > 1 && (
        <TextInput
          type='date'
          label={t('pages.server.schedules.triggers.cron.form.weekAnchor', {})}
          value={value.weekAnchor ?? ''}
          error={errors('weekAnchor')}
          onChange={(e) => onChange({ ...value, weekAnchor: e.currentTarget.value || null })}
        />
      )}

      <div className='rounded-md bg-(--mantine-color-default-hover) p-3'>
        <Text size='sm' fw={500}>
          {t('pages.server.schedules.cron.nextRuns', {})}
        </Text>
        {runs.length > 0 ? (
          <ul className='text-sm my-1'>
            {runs.map((run) => (
              <li key={run.getTime()}>{formatDateTimeAsTimezone(run, timezone)}</li>
            ))}
          </ul>
        ) : (
          <Text size='sm'>{t('common.never', {})}</Text>
        )}
        <Text size='xs' c='dimmed'>
          {t('pages.server.schedules.triggers.cron.timezoneHint', { timezone })}
        </Text>
      </div>
    </Stack>
  );
}
