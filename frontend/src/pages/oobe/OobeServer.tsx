import { faChevronLeft, faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import getEggRepositoryEggs from '@/api/admin/egg-repositories/eggs/getEggRepositoryEggs.ts';
import installEgg from '@/api/admin/egg-repositories/eggs/installEgg.ts';
import createNest from '@/api/admin/nests/createNest.ts';
import getAvailableNodeAllocations from '@/api/admin/nodes/allocations/getAvailableNodeAllocations.ts';
import createServer from '@/api/admin/servers/createServer.ts';
import { getEmptyPaginationSet, httpErrorToHuman } from '@/api/axios.ts';
import AlertError from '@/elements/alerts/AlertError.tsx';
import Button from '@/elements/buttons/Button.tsx';
import Card from '@/elements/data-display/Card.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import MultiSelect from '@/elements/input/MultiSelect.tsx';
import NumberInput from '@/elements/input/NumberInput.tsx';
import Select from '@/elements/input/Select.tsx';
import SizeInput from '@/elements/input/SizeInput.tsx';
import Switch from '@/elements/input/Switch.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import Text from '@/elements/typography/Text.tsx';
import Title from '@/elements/typography/Title.tsx';
import { formatAllocation } from '@/lib/domain/server.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { to } from '@/lib/routes.ts';
import { adminEggRepositoryEggSchema } from '@/lib/schemas/admin/eggRepositories.ts';
import { adminEggSchema } from '@/lib/schemas/admin/eggs.ts';
import { adminNestSchema } from '@/lib/schemas/admin/nests.ts';
import { adminNodeAllocationSchema } from '@/lib/schemas/admin/nodes.ts';
import { oobeServerSchema } from '@/lib/schemas/oobe.ts';
import { liveValidation } from '@/plugins/form/liveValidation.ts';
import { useInfiniteSearchableResource } from '@/plugins/resource/useInfiniteSearchableResource.ts';
import { useAuth } from '@/providers/contexts/authContext.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { OobeComponentProps } from '@/routers/OobeRouter.tsx';

export default function OobeServer({ onNext, onBack, canGoBack, skipFrom, data }: OobeComponentProps) {
  const { t } = useTranslations();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [createdNest, setCreatedNest] = useState<z.infer<typeof adminNestSchema> | null>(null);
  const [installedEgg, setInstalledEgg] = useState<{
    repositoryEggUuid: string;
    nestUuid: string | null;
    egg: z.infer<typeof adminEggSchema>;
  } | null>(null);
  const [openModal, setOpenModal] = useState<'confirm-no-allocation' | null>(null);

  const node = data.nodes[0] ?? null;
  const existingServer = data.servers[0] ?? null;
  const missingRequirement = !node
    ? t('pages.oobe.server.error.noNodes', {})
    : data.eggRepositories.length === 0
      ? t('pages.oobe.server.error.noEggRepositories', {})
      : null;

  const [selectedEggRepositoryUuid, setSelectedEggRepositoryUuid] = useState<string | null>(null);
  const [selectedEgg, setSelectedEgg] = useState<z.infer<typeof adminEggRepositoryEggSchema> | null>(null);

  const selectedEggRepository = data.eggRepositories.find((repo) => repo.uuid === selectedEggRepositoryUuid) ?? null;
  const needsNest = !!selectedEggRepository && !selectedEggRepository.defaultNest;

  const eggs = useInfiniteSearchableResource<z.infer<typeof adminEggRepositoryEggSchema>>({
    queryKey: selectedEggRepositoryUuid
      ? queryKeys.admin.eggRepositories.eggs(selectedEggRepositoryUuid)
      : ['oobe', 'eggs'],
    fetcher: (page, search) =>
      selectedEggRepositoryUuid
        ? getEggRepositoryEggs(selectedEggRepositoryUuid, page, search)
        : Promise.resolve(getEmptyPaginationSet()),
    deps: [selectedEggRepositoryUuid],
  });
  const availablePrimaryAllocations = useInfiniteSearchableResource<z.infer<typeof adminNodeAllocationSchema>>({
    queryKey: node ? queryKeys.admin.nodes.availableAllocations(node.uuid) : ['oobe', 'primary-allocations'],
    fetcher: (page, search) =>
      node ? getAvailableNodeAllocations(node.uuid, page, search) : Promise.resolve(getEmptyPaginationSet()),
    deps: [node?.uuid],
  });
  const availableAllocations = useInfiniteSearchableResource<z.infer<typeof adminNodeAllocationSchema>>({
    queryKey: node ? queryKeys.admin.nodes.availableAllocations(node.uuid) : ['oobe', 'allocations'],
    fetcher: (page, search) =>
      node ? getAvailableNodeAllocations(node.uuid, page, search) : Promise.resolve(getEmptyPaginationSet()),
    deps: [node?.uuid],
  });

  const form = useForm<z.infer<typeof oobeServerSchema>>({
    initialValues: {
      nestName: null,
      name: '',
      limits: { cpu: 100, memory: 1024, swap: 0, disk: 10240 },
      image: '',
      startOnCompletion: true,
      featureLimits: { allocations: 5, databases: 5, backups: 5, schedules: 5 },
      allocationUuid: null,
      allocationUuids: [],
    },
    ...liveValidation,
    validate: zod4Resolver(oobeServerSchema),
  });

  useEffect(() => {
    if (!selectedEgg) return;
    form.setFieldValue('image', Object.values(selectedEgg.exportedEgg.dockerImages)[0] ?? '');
  }, [selectedEgg]);

  const onSubmit = async () => {
    setLoading(true);

    try {
      let nestUuid: string | null = null;
      if (needsNest) {
        const nestName = form.getValues().nestName!;
        const nest =
          createdNest?.name === nestName
            ? createdNest
            : await createNest({ author: user!.email, name: nestName, description: null });
        setCreatedNest(nest);
        nestUuid = nest.uuid;
      }

      const repositoryEggUuid = selectedEgg!.uuid;
      let egg =
        installedEgg?.repositoryEggUuid === repositoryEggUuid && installedEgg.nestUuid === nestUuid
          ? installedEgg.egg
          : null;
      if (!egg) {
        egg = (await installEgg(selectedEggRepositoryUuid!, repositoryEggUuid, nestUuid)).egg;
        setInstalledEgg({ repositoryEggUuid, nestUuid, egg });
      }

      await createServer({
        externalId: null,
        name: form.getValues().name,
        description: null,
        startOnCompletion: form.getValues().startOnCompletion,
        skipInstaller: false,
        limits: {
          cpu: form.getValues().limits.cpu,
          memory: form.getValues().limits.memory,
          memoryOverhead: 0,
          swap: form.getValues().limits.swap,
          disk: form.getValues().limits.disk,
          ioWeight: null,
        },
        pinnedCpus: [],
        startup: egg.startupCommands['Default'] || Object.values(egg.startupCommands)[0] || '',
        image: form.getValues().image,
        labels: {},
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        hugepagesPassthroughEnabled: false,
        kvmPassthroughEnabled: false,
        featureLimits: {
          allocations: form.getValues().featureLimits.allocations,
          databases: form.getValues().featureLimits.databases,
          backups: form.getValues().featureLimits.backups,
          schedules: form.getValues().featureLimits.schedules,
        },
        nodeUuid: node!.uuid,
        ownerUuid: user!.uuid,
        eggUuid: egg.uuid,
        backupConfigurationUuid: null,
        allocationUuid: form.getValues().allocationUuid,
        allocationUuids: form.getValues().allocationUuids,
        variables: [],
      });

      await data.refetch();
      onNext();
    } catch (msg) {
      setError(httpErrorToHuman(msg));
    }
    setLoading(false);
  };

  return (
    <Stack gap='lg'>
      <ConfirmationModal
        opened={openModal === 'confirm-no-allocation'}
        onClose={() => setOpenModal(null)}
        title={t('pages.admin.servers.tabs.general.page.modal.confirmNoAllocation.title', {})}
        confirm={t('pages.admin.servers.tabs.general.page.modal.confirmNoAllocation.button.confirm', {})}
        onConfirmed={() => {
          setOpenModal(null);
          onSubmit();
        }}
      >
        {t('pages.admin.servers.tabs.general.page.modal.confirmNoAllocation.content', {})}
      </ConfirmationModal>

      <Title order={2}>{t('pages.oobe.server.title', {})}</Title>

      {error && <AlertError error={error} setError={setError} />}

      <Stack gap='xl'>
        {existingServer ? (
          <Card>
            <Stack gap='sm'>
              <Title order={4}>{existingServer.name}</Title>
              <Text size='sm' c='dimmed'>
                {t('pages.oobe.server.existingServer', {})}
              </Text>
            </Stack>
          </Card>
        ) : missingRequirement ? (
          <Alert color='yellow' icon={faExclamationTriangle}>
            <Stack gap='sm' align='flex-start'>
              {missingRequirement}
              {node && (
                <Button
                  size='compact-sm'
                  variant='light'
                  color='yellow'
                  onClick={() => navigate(to('/repositories', '/oobe'))}
                >
                  {t('pages.oobe.server.button.importRepositories', {})}
                </Button>
              )}
            </Stack>
          </Alert>
        ) : (
          <Stack gap='sm'>
            <Card>
              <Stack gap='sm'>
                <Title order={4}>{t('pages.oobe.server.egg.title', {})}</Title>
                <Text size='sm'>{t('pages.oobe.server.egg.description', {})}</Text>

                <div className='flex flex-col sm:flex-row gap-2'>
                  <Select
                    withAsterisk
                    className='flex-1'
                    label={t('pages.oobe.server.egg.form.eggRepository', {})}
                    data={data.eggRepositories.map((repo) => ({
                      label: repo.name,
                      value: repo.uuid,
                    }))}
                    value={selectedEggRepositoryUuid}
                    onChange={(val) => {
                      setSelectedEggRepositoryUuid(val);
                      setSelectedEgg(null);
                    }}
                  />
                  <Select
                    withAsterisk
                    className='flex-1'
                    label={t('common.form.egg', {})}
                    data={eggs.items.map((egg) => ({
                      label: egg.exportedEgg.name,
                      value: egg.uuid,
                    }))}
                    searchable
                    searchValue={eggs.search}
                    onSearchChange={eggs.setSearch}
                    infiniteScroll={eggs.infiniteScroll}
                    loading={eggs.loading}
                    disabled={!selectedEggRepositoryUuid}
                    value={selectedEgg?.uuid}
                    onChange={(val) => setSelectedEgg(eggs.items.find((e) => e.uuid === val)!)}
                  />
                </div>

                {needsNest && (
                  <Stack gap='xs'>
                    <Text size='sm'>{t('pages.oobe.server.egg.nestDescription', {})}</Text>
                    <TextInput
                      withAsterisk
                      label={t('pages.oobe.server.egg.form.nestName', {})}
                      key={form.key('nestName')}
                      {...form.getInputProps('nestName')}
                    />
                  </Stack>
                )}
              </Stack>
            </Card>

            <Card>
              <Stack>
                <Title order={4}>{t('pages.oobe.server.server.title', {})}</Title>

                <TextInput
                  withAsterisk
                  label={t('common.form.serverName', {})}
                  placeholder={t('pages.admin.servers.tabs.general.page.form.serverNamePlaceholder', {})}
                  key={form.key('name')}
                  {...form.getInputProps('name')}
                />

                <div className='flex flex-col sm:flex-row gap-2'>
                  <NumberInput
                    withAsterisk
                    className='flex-1'
                    label={t('pages.admin.servers.tabs.general.page.form.cpuLimit', {})}
                    description={`${t('pages.admin.servers.tabs.general.page.form.cpuLimitDescription', {})} ${t('pages.admin.servers.tabs.general.page.form.cpuLimitTooltip', {})}`}
                    placeholder='100'
                    min={0}
                    key={form.key('limits.cpu')}
                    {...form.getInputProps('limits.cpu')}
                  />
                  <SizeInput
                    withAsterisk
                    label={t('pages.admin.servers.tabs.general.page.form.swap', {})}
                    description={`${t('pages.admin.servers.tabs.general.page.form.swapDescription', {})} ${t('pages.admin.servers.tabs.general.page.form.swapTooltip', {})}`}
                    mode='mb'
                    min={-1}
                    className='flex-1'
                    value={form.getValues().limits.swap}
                    error={form.errors['limits.swap']}
                    onChange={form.getInputProps('limits.swap').onChange}
                  />
                </div>

                <div className='flex flex-col sm:flex-row gap-2'>
                  <SizeInput
                    withAsterisk
                    label={t('common.form.memory', {})}
                    description={`${t('pages.admin.servers.tabs.general.page.form.memoryDescription', {})} ${t('common.form.unlimitedHint', {})}`}
                    mode='mb'
                    min={0}
                    className='flex-1'
                    value={form.getValues().limits.memory}
                    error={form.errors['limits.memory']}
                    onChange={form.getInputProps('limits.memory').onChange}
                  />
                  <SizeInput
                    withAsterisk
                    label={t('pages.admin.servers.tabs.general.page.form.diskSpace', {})}
                    description={`${t('pages.admin.servers.tabs.general.page.form.diskSpaceDescription', {})} ${t('pages.admin.servers.tabs.general.page.form.diskSpaceTooltip', {})}`}
                    mode='mb'
                    min={0}
                    className='flex-1'
                    value={form.getValues().limits.disk}
                    error={form.errors['limits.disk']}
                    onChange={form.getInputProps('limits.disk').onChange}
                  />
                </div>

                <Select
                  withAsterisk
                  label={t('common.form.dockerImage', {})}
                  placeholder='ghcr.io/...'
                  data={Object.entries(selectedEgg?.exportedEgg.dockerImages || {}).map(([label, value]) => ({
                    label,
                    value,
                  }))}
                  searchable
                  disabled={!selectedEgg}
                  key={form.key('image')}
                  {...form.getInputProps('image')}
                />

                <Switch
                  label={t('pages.admin.servers.tabs.general.page.form.startOnCompletion', {})}
                  description={t('pages.admin.servers.tabs.general.page.form.startOnCompletionDescription', {})}
                  key={form.key('startOnCompletion')}
                  {...form.getInputProps('startOnCompletion', { type: 'checkbox' })}
                />

                <div className='grid grid-cols-2 sm:grid-cols-4 gap-2'>
                  <NumberInput
                    withAsterisk
                    label={t('pages.admin.servers.tabs.general.page.form.allocationsLimit', {})}
                    placeholder='0'
                    min={0}
                    key={form.key('featureLimits.allocations')}
                    {...form.getInputProps('featureLimits.allocations')}
                  />
                  <NumberInput
                    withAsterisk
                    label={t('pages.admin.servers.tabs.general.page.form.databasesLimit', {})}
                    placeholder='0'
                    min={0}
                    key={form.key('featureLimits.databases')}
                    {...form.getInputProps('featureLimits.databases')}
                  />
                  <NumberInput
                    withAsterisk
                    label={t('pages.admin.servers.tabs.general.page.form.backupsLimit', {})}
                    placeholder='0'
                    min={0}
                    key={form.key('featureLimits.backups')}
                    {...form.getInputProps('featureLimits.backups')}
                  />
                  <NumberInput
                    withAsterisk
                    label={t('pages.admin.servers.tabs.general.page.form.schedulesLimit', {})}
                    placeholder='0'
                    min={0}
                    key={form.key('featureLimits.schedules')}
                    {...form.getInputProps('featureLimits.schedules')}
                  />
                </div>

                <div className='flex flex-col sm:flex-row gap-2'>
                  <Select
                    className='flex-1'
                    label={t('common.form.primaryAllocation', {})}
                    data={availablePrimaryAllocations.items
                      .filter((alloc) => !form.getValues().allocationUuids.includes(alloc.uuid))
                      .map((alloc) => ({
                        label: formatAllocation(alloc),
                        value: alloc.uuid,
                      }))}
                    searchable
                    searchValue={availablePrimaryAllocations.search}
                    onSearchChange={availablePrimaryAllocations.setSearch}
                    infiniteScroll={availablePrimaryAllocations.infiniteScroll}
                    allowDeselect
                    key={form.key('allocationUuid')}
                    {...form.getInputProps('allocationUuid')}
                  />
                  <MultiSelect
                    className='flex-1'
                    label={t('common.form.additionalAllocations', {})}
                    data={availableAllocations.items
                      .filter((alloc) => alloc.uuid !== form.getValues().allocationUuid)
                      .map((alloc) => ({
                        label: formatAllocation(alloc),
                        value: alloc.uuid,
                      }))}
                    searchable
                    searchValue={availableAllocations.search}
                    onSearchChange={availableAllocations.setSearch}
                    infiniteScroll={availableAllocations.infiniteScroll}
                    key={form.key('allocationUuids')}
                    {...form.getInputProps('allocationUuids')}
                  />
                </div>
              </Stack>
            </Card>
          </Stack>
        )}

        <Group justify='flex-end'>
          {canGoBack && (
            <Button variant='subtle' onClick={onBack} leftSection={<FontAwesomeIcon icon={faChevronLeft} />}>
              {t('common.button.back', {})}
            </Button>
          )}
          {!existingServer && (
            <Button variant='outline' onClick={() => skipFrom('server')}>
              {t('common.button.skip', {})}
            </Button>
          )}
          {existingServer ? (
            <Button onClick={() => onNext()}>{t('common.button.continue', {})}</Button>
          ) : missingRequirement ? null : (
            <Button
              type='submit'
              disabled={!selectedEgg || !form.isValid() || (needsNest && !form.getValues().nestName)}
              loading={loading}
              onClick={() => (!form.getValues().allocationUuid ? setOpenModal('confirm-no-allocation') : onSubmit())}
            >
              {t('pages.oobe.server.button.create', {})}
            </Button>
          )}
        </Group>
      </Stack>
    </Stack>
  );
}
