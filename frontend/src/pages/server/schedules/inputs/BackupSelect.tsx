import { useQuery } from '@tanstack/react-query';
import getBackupGroups from '@/api/server/backups/groups/getBackupGroups.ts';
import Select from '@/elements/input/Select.tsx';
import Switch from '@/elements/input/Switch.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';
import type { BackupSelector } from '../types.ts';
import { FieldErrors } from '../lib/validation.ts';
import DynamicInput from './DynamicInput.tsx';

interface BackupGroupSelectProps {
  label: string;
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  error?: string;
}

export function BackupGroupSelect({ label, value, onChange, error }: BackupGroupSelectProps) {
  const { t } = useTranslations();
  const serverUuid = useServerStore((state) => state.server.uuid);
  const canRead = useServerCan('backup-groups.read');

  const { data: groups = [] } = useQuery({
    queryKey: queryKeys.server(serverUuid).backups.groups.all(),
    queryFn: () => getBackupGroups(serverUuid),
    enabled: canRead,
  });

  const options = groups.map((group) => ({ value: group.uuid, label: group.name }));

  if (value && !groups.some((group) => group.uuid === value)) options.push({ value, label: value });

  if (options.length === 0) return null;

  return (
    <Select
      label={label}
      placeholder={t('pages.server.backups.modal.createBackup.noGroup', {})}
      clearable
      data={options}
      value={value ?? null}
      error={error}
      onChange={onChange}
    />
  );
}

interface BackupSelectProps {
  label: string;
  value: BackupSelector;
  onChange: (value: BackupSelector) => void;
  errors: FieldErrors;
}

const modes = ['latest', 'oldest', 'name', 'uuid'] as const;

export default function BackupSelect({ label, value, onChange, errors }: BackupSelectProps) {
  const { t } = useTranslations();

  const setMode = (mode: BackupSelector['mode']) => {
    const backupGroupUuid = value.mode === 'uuid' ? null : value.backupGroupUuid;

    if (mode === 'uuid') onChange({ mode, uuid: '' });
    else if (mode === 'name') onChange({ mode, name: '', oldest: false, backupGroupUuid });
    else onChange({ mode, backupGroupUuid });
  };

  return (
    <Stack gap='sm'>
      <Select
        withAsterisk
        label={label}
        data={modes.map((mode) => ({
          value: mode,
          label: t(`pages.server.schedules.steps.restoreBackup.form.selector.${mode}`, {}),
        }))}
        value={value.mode}
        onChange={(mode) => mode && setMode(mode as BackupSelector['mode'])}
      />

      {value.mode === 'uuid' && (
        <DynamicInput
          label={t('pages.server.schedules.steps.restoreBackup.form.backupUuid', {})}
          value={value.uuid}
          error={errors('uuid')}
          onChange={(uuid) => onChange({ ...value, uuid: uuid ?? '' })}
        />
      )}

      {value.mode === 'name' && (
        <>
          <DynamicInput
            label={t('pages.server.schedules.steps.restoreBackup.form.backupName', {})}
            value={value.name}
            error={errors('name')}
            onChange={(name) => onChange({ ...value, name: name ?? '' })}
          />
          <Switch
            label={t('pages.server.schedules.steps.restoreBackup.form.selector.oldestFirst', {})}
            checked={value.oldest ?? false}
            onChange={(e) => onChange({ ...value, oldest: e.currentTarget.checked })}
          />
        </>
      )}

      {value.mode !== 'uuid' && (
        <BackupGroupSelect
          label={t('pages.server.backupGroups.group', {})}
          value={value.backupGroupUuid}
          error={errors('backupGroupUuid')}
          onChange={(backupGroupUuid) => onChange({ ...value, backupGroupUuid })}
        />
      )}
    </Stack>
  );
}
