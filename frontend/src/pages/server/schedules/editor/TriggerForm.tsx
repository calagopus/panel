import Select from '@/elements/input/Select.tsx';
import Switch from '@/elements/input/Switch.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Text from '@/elements/typography/Text.tsx';
import {
  mappingToSelectData,
  serverBackupStatusLabelMapping,
  serverPowerActionLabelMapping,
  serverPowerStateLabelMapping,
} from '@/lib/enums.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { Trigger } from '../types.ts';
import CronBuilder from '../inputs/CronBuilder.tsx';
import DurationInput from '../inputs/DurationInput.tsx';
import UsageFields from '../inputs/UsageFields.tsx';
import VariableInput from '../inputs/VariableInput.tsx';
import { describeTrigger } from '../lib/describe.ts';
import { useAllSchedules } from '../lib/useAllSchedules.ts';
import { FieldErrors } from '../lib/validation.ts';

const MAX_HOLD_MS = 24 * 60 * 60 * 1000;

interface TriggerFormProps {
  trigger: Trigger;
  scheduleUuid: string;
  onChange: (trigger: Trigger) => void;
  errors: FieldErrors;
}

export default function TriggerForm({ trigger, scheduleUuid, onChange, errors }: TriggerFormProps) {
  const { t } = useTranslations();
  const { data: schedules, isFetching } = useAllSchedules(trigger.type === 'schedule_completion');

  switch (trigger.type) {
    case 'cron':
      return <CronBuilder value={trigger} errors={errors} onChange={onChange} />;
    case 'power_action':
      return (
        <Select
          withAsterisk
          label={t('common.form.powerAction', {})}
          data={mappingToSelectData(serverPowerActionLabelMapping)}
          value={trigger.action}
          onChange={(action) => action && onChange({ ...trigger, action: action as typeof trigger.action })}
        />
      );
    case 'server_state':
      return (
        <Select
          withAsterisk
          label={t('pages.server.schedules.form.serverState', {})}
          data={mappingToSelectData(serverPowerStateLabelMapping)}
          value={trigger.state}
          onChange={(state) => state && onChange({ ...trigger, state: state as typeof trigger.state })}
        />
      );
    case 'backup_status':
    case 'database_backup_status':
      return (
        <Select
          withAsterisk
          label={t('pages.server.schedules.triggers.backupStatus.form.backupStatus', {})}
          data={mappingToSelectData(serverBackupStatusLabelMapping)}
          value={trigger.status}
          onChange={(status) => status && onChange({ ...trigger, status: status as typeof trigger.status })}
        />
      );
    case 'schedule_completion':
      return (
        <Stack gap='sm'>
          <Select
            withAsterisk
            searchable
            loading={isFetching && !schedules}
            label={t('pages.server.schedules.triggers.scheduleCompletion.form.schedule', {})}
            data={(schedules ?? [])
              .filter((schedule) => schedule.uuid !== scheduleUuid || schedule.uuid === trigger.schedule)
              .map((schedule) => ({ value: schedule.uuid, label: schedule.name }))}
            value={trigger.schedule || null}
            error={errors('schedule')}
            onChange={(schedule) => schedule && onChange({ ...trigger, schedule })}
          />
          <Select
            withAsterisk
            label={t('pages.server.schedules.triggers.scheduleCompletion.form.completionStatus', {})}
            data={[
              { value: 'true', label: t('common.badge.successful', {}) },
              { value: 'false', label: t('common.badge.failed', {}) },
            ]}
            value={String(trigger.successful)}
            onChange={(successful) => onChange({ ...trigger, successful: successful === 'true' })}
          />
        </Stack>
      );
    case 'resource_usage':
      return (
        <Stack gap='sm'>
          <UsageFields value={trigger} errors={errors} onChange={onChange} />
          <DurationInput
            wholeSeconds
            label={t('pages.server.schedules.form.holdFor', {})}
            max={MAX_HOLD_MS}
            value={trigger.forSeconds * 1000}
            error={errors('forSeconds')}
            onChange={(value) => onChange({ ...trigger, forSeconds: value / 1000 })}
          />
        </Stack>
      );
    case 'console_line':
      return (
        <Stack gap='sm'>
          <TextInput
            withAsterisk
            label={t('common.form.lineContains', {})}
            maxLength={1024}
            value={trigger.contains}
            error={errors('contains')}
            onChange={(e) => onChange({ ...trigger, contains: e.currentTarget.value })}
          />
          <Switch
            label={t('pages.server.schedules.form.caseInsensitive', {})}
            checked={trigger.caseInsensitive}
            onChange={(e) => onChange({ ...trigger, caseInsensitive: e.currentTarget.checked })}
          />
          <VariableInput
            output
            nullable
            label={t('pages.server.schedules.form.outputInto', {})}
            value={trigger.outputInto}
            error={errors('outputInto')}
            onChange={(outputInto) => onChange({ ...trigger, outputInto })}
          />
        </Stack>
      );
    case 'crash':
      return (
        <Text size='sm' c='dimmed'>
          {describeTrigger(trigger)}
        </Text>
      );
  }
}
