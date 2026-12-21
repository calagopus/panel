import { faBroom, faPlus, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { UseFormReturnType } from '@mantine/form';
import cronstrue from 'cronstrue';
import { z } from 'zod';
import getNodes from '@/api/admin/nodes/getNodes.ts';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Button from '@/elements/buttons/Button.tsx';
import Card from '@/elements/data-display/Card.tsx';
import TitleCard from '@/elements/data-display/TitleCard.tsx';
import { type FieldDef, FormEngine } from '@/elements/form-engine/index.ts';
import MultiKeyValueInput from '@/elements/input/MultiKeyValueInput.tsx';
import MultiSelect from '@/elements/input/MultiSelect.tsx';
import SecretInput from '@/elements/input/SecretInput.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Text from '@/elements/typography/Text.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { adminBackupConfigurationResticUpdateSchema } from '@/lib/schemas/admin/backupConfigurations.ts';
import { adminNodeSchema } from '@/lib/schemas/admin/nodes.ts';
import { useInfiniteSearchableResource } from '@/plugins/resource/useInfiniteSearchableResource.ts';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import BackupProviderSection from './BackupProviderSection.tsx';

type ResticFormValues = z.infer<typeof adminBackupConfigurationResticUpdateSchema>;
type ResticForm = UseFormReturnType<ResticFormValues>;
type NodeResource = ReturnType<typeof useInfiniteSearchableResource<z.infer<typeof adminNodeSchema>>>;

function cronDescription(cron: string, language: string): string | null {
  try {
    return cronstrue.toString(cron, { locale: language });
  } catch {
    return null;
  }
}

function PruneJobRow({ form, index, nodes }: { form: ResticForm; index: number; nodes: NodeResource }) {
  const { t, language } = useTranslations();

  const description = cronDescription(form.values.pruneJobs[index].cron, language);

  return (
    <Card withBorder padding='md'>
      <Group align='flex-start' wrap='nowrap'>
        <Stack gap='xs' className='flex-1'>
          <TextInput
            withAsterisk
            label={t('pages.admin.backupConfigurations.tabs.general.page.restic.form.cronSchedule', {})}
            placeholder='0 0 0 * * *'
            description={
              description ??
              t('pages.admin.backupConfigurations.tabs.general.page.restic.form.cronScheduleDescription', {})
            }
            key={form.key(`pruneJobs.${index}.cron`)}
            {...form.getInputProps(`pruneJobs.${index}.cron`)}
          />
          <MultiSelect
            searchable
            label={t('pages.admin.backupConfigurations.tabs.general.page.restic.form.nodes', {})}
            placeholder={t('pages.admin.backupConfigurations.tabs.general.page.restic.form.nodesPlaceholder', {})}
            data={nodes.items.map((node) => ({ value: node.uuid, label: node.name }))}
            searchValue={nodes.search}
            onSearchChange={nodes.setSearch}
            infiniteScroll={nodes.infiniteScroll}
            filter={({ options }) => options}
            loading={nodes.loading}
            key={form.key(`pruneJobs.${index}.nodes`)}
            {...form.getInputProps(`pruneJobs.${index}.nodes`)}
          />
        </Stack>
        <ActionIcon color='red' variant='subtle' onClick={() => form.removeListItem('pruneJobs', index)}>
          <FontAwesomeIcon icon={faTrash} />
        </ActionIcon>
      </Group>
    </Card>
  );
}

export default function BackupRestic({
  form,
  secretKept = false,
  onRemove,
}: {
  form: ResticForm;
  secretKept?: boolean;
  onRemove?: () => void;
}) {
  const { t } = useTranslations();
  const canReadNodes = useAdminCan('nodes.read');
  const pruneJobs = form.values.pruneJobs ?? [];
  const missingVariables = secretKept
    ? []
    : Object.entries(form.values.environment)
        .filter(([key, value]) => key !== 'RESTIC_PASSWORD' && !value)
        .map(([key]) => key);

  const nodes = useInfiniteSearchableResource<z.infer<typeof adminNodeSchema>>({
    queryKey: queryKeys.admin.nodes.all(),
    fetcher: (page, search) => getNodes(page, search),
    canRequest: canReadNodes,
  });

  const fields: FieldDef<ResticFormValues>[] = [
    {
      type: 'text',
      name: 'repository',
      label: t('pages.admin.backupConfigurations.tabs.general.page.restic.form.repository', {}),
      required: true,
    },
    {
      type: 'number',
      name: 'retryLockSeconds',
      label: t('pages.admin.backupConfigurations.tabs.general.page.restic.form.retryLockSeconds', {}),
      required: true,
    },
  ];

  return (
    <BackupProviderSection
      title={t('pages.admin.backupConfigurations.tabs.general.page.restic.title', {})}
      onRemove={onRemove}
    >
      <Stack>
        <FormEngine form={form} fields={fields} />

        <SecretInput
          withAsterisk={!secretKept}
          label={t('common.form.password', {})}
          stored={secretKept}
          withGenerator
          error={form.errors['environment.RESTIC_PASSWORD']}
          value={form.values.environment?.RESTIC_PASSWORD ?? null}
          onChange={(e) => form.setFieldValue('environment.RESTIC_PASSWORD', e.target.value)}
        />

        <MultiKeyValueInput
          label={t('pages.admin.backupConfigurations.tabs.general.page.restic.form.environmentVariables', {})}
          allowReordering={false}
          options={Object.fromEntries(
            Object.entries(form.values.environment).map(([key, value]) => [key, value ?? '']),
          )}
          onChange={(e) => form.setFieldValue('environment', e)}
          placeholderValue={secretKept ? t('common.elements.secretInput.keepDescription', {}) : undefined}
          transformValue={(key, value) => (key === 'AWS_SECRET_ACCESS_KEY' ? '*'.repeat(value.length) : value)}
          hideKey={(key) => key === 'RESTIC_PASSWORD'}
        />

        {missingVariables.length > 0 && (
          <Text size='sm' c='red'>
            {t('pages.admin.backupConfigurations.tabs.general.page.restic.form.environmentVariablesMissing', {
              keys: missingVariables.join(', '),
            })}
          </Text>
        )}
      </Stack>

      <TitleCard
        title={t('pages.admin.backupConfigurations.tabs.general.page.restic.pruneJobs.title', {})}
        icon={faBroom}
        className='mt-2'
      >
        <Stack>
          <Text size='sm' c='dimmed'>
            {t('pages.admin.backupConfigurations.tabs.general.page.restic.pruneJobs.description', {})}
          </Text>

          {pruneJobs.map((_, index) => (
            <PruneJobRow key={form.key(`pruneJobs.${index}`)} form={form} index={index} nodes={nodes} />
          ))}

          <Group>
            <Button
              variant='light'
              leftSection={<FontAwesomeIcon icon={faPlus} />}
              onClick={() => form.insertListItem('pruneJobs', { cron: '0 0 0 * * *', nodes: [] })}
            >
              {t('pages.admin.backupConfigurations.tabs.general.page.restic.pruneJobs.button.add', {})}
            </Button>
          </Group>
        </Stack>
      </TitleCard>
    </BackupProviderSection>
  );
}
