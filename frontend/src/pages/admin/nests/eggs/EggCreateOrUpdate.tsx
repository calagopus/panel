import { faPlay } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useForm } from '@mantine/form';
import { useQueryClient } from '@tanstack/react-query';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { ChangeEvent, useState } from 'react';
import { z } from 'zod';
import getEggRepositoryEggs from '@/api/admin/egg-repositories/eggs/getEggRepositoryEggs.ts';
import getEggRepositories from '@/api/admin/egg-repositories/getEggRepositories.ts';
import getEggCounts from '@/api/admin/eggs/getEggCounts.ts';
import createEgg from '@/api/admin/nests/eggs/createEgg.ts';
import deleteEgg from '@/api/admin/nests/eggs/deleteEgg.ts';
import exportEgg from '@/api/admin/nests/eggs/exportEgg.ts';
import getEgg from '@/api/admin/nests/eggs/getEgg.ts';
import updateEgg from '@/api/admin/nests/eggs/updateEgg.ts';
import updateEggUsingImport from '@/api/admin/nests/eggs/updateEggUsingImport.ts';
import updateEggUsingRepository from '@/api/admin/nests/eggs/updateEggUsingRepository.ts';
import { getEmptyPaginationSet, httpErrorToHuman } from '@/api/axios.ts';
import Button from '@/elements/buttons/Button.tsx';
import { AdminCan } from '@/elements/Can.tsx';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import TitleCard from '@/elements/data-display/TitleCard.tsx';
import MultiKeyValueInput from '@/elements/input/MultiKeyValueInput.tsx';
import Select from '@/elements/input/Select.tsx';
import Switch from '@/elements/input/Switch.tsx';
import TagsInput from '@/elements/input/TagsInput.tsx';
import TextArea from '@/elements/input/TextArea.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import { toPterodactylEgg } from '@/lib/domain/pterodactylEgg.ts';
import { downloadExportFile, type ResourceExportFormat } from '@/lib/download/export.ts';
import { parseStructuredDocument } from '@/lib/parseStructuredDocument.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { adminEggRepositoryEggSchema, adminEggRepositorySchema } from '@/lib/schemas/admin/eggRepositories.ts';
import { adminEggSchema, adminEggUpdateSchema } from '@/lib/schemas/admin/eggs.ts';
import { adminNestSchema } from '@/lib/schemas/admin/nests.ts';
import { liveValidation } from '@/plugins/form/liveValidation.ts';
import { useFormDraft } from '@/plugins/form/useFormDraft.ts';
import { useHydrateForm } from '@/plugins/form/useHydrateForm.ts';
import { useInfiniteSearchableResource } from '@/plugins/resource/useInfiniteSearchableResource.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useResourceForm } from '@/plugins/resource/useResourceForm.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { trackActivity } from '@/stores/activity.ts';
import { EggExportMenu, EggUpdateFromMenu } from './EggActionsMenu.tsx';
import EggConfigFilesEditor from './EggConfigFilesEditor.tsx';
import EggCrashDetectionEditor from './EggCrashDetectionEditor.tsx';
import { DEFAULT_EGG_CONFIG_SCRIPT, eggEmptyFormValues, eggToFormValues } from './eggFormValues.ts';
import EggStopConfigEditor from './EggStopConfigEditor.tsx';
import EggDuplicateModal from './modals/EggDuplicateModal.tsx';
import EggMoveModal from './modals/EggMoveModal.tsx';
import EggUpdateUrlModal from './modals/EggUpdateUrlModal.tsx';

export default function EggCreateOrUpdate({
  contextNest,
  contextEgg,
}: {
  contextNest: z.infer<typeof adminNestSchema>;
  contextEgg?: z.infer<typeof adminEggSchema>;
}) {
  const { addToast } = useToast();
  const { t, tItem } = useTranslations();
  const queryClient = useQueryClient();

  const [isValid, setIsValid] = useState(false);
  const [openModal, setOpenModal] = useState<'move' | 'delete' | 'duplicate' | 'updateUrl' | null>(null);
  const [selectedEggRepositoryUuid, setSelectedEggRepositoryUuid] = useState<string>(
    contextEgg?.eggRepositoryEgg?.eggRepository.uuid ?? '',
  );

  const form = useForm<z.infer<typeof adminEggUpdateSchema>>({
    mode: 'uncontrolled',
    initialValues: eggEmptyFormValues,
    onValuesChange: () => {
      setIsValid(form.isValid());
      syncDraft();
    },
    ...liveValidation,
    validate: zod4Resolver(adminEggUpdateSchema),
  });

  const { loading, setLoading, doCreateOrUpdate, doDelete } = useResourceForm<
    z.infer<typeof adminEggUpdateSchema>,
    z.infer<typeof adminEggSchema>
  >({
    form,
    createFn: () =>
      createEgg(contextNest.uuid, {
        ...adminEggUpdateSchema.parse(form.getValues()),
        configScript: DEFAULT_EGG_CONFIG_SCRIPT,
      }),
    updateFn: contextEgg
      ? () => updateEgg(contextNest.uuid, contextEgg.uuid, adminEggUpdateSchema.parse(form.getValues()))
      : undefined,
    deleteFn: contextEgg ? () => deleteEgg(contextNest.uuid, contextEgg.uuid) : undefined,
    doUpdate: !!contextEgg,
    basePath: `/admin/nests/${contextNest.uuid}/eggs`,
    resourceName: t('pages.admin.nests.tabs.eggs.page.resourceName', {}),
  });

  useHydrateForm(form, contextEgg, eggToFormValues);
  const syncDraft = useFormDraft(form, 'general');

  const eggRepositories = useInfiniteSearchableResource<z.infer<typeof adminEggRepositorySchema>>({
    queryKey: queryKeys.admin.eggRepositories.all(),
    fetcher: (page, search) => getEggRepositories(page, search),
    defaultSearchValue: contextEgg?.eggRepositoryEgg?.eggRepository.name,
  });
  const eggRepositoryEggs = useInfiniteSearchableResource<z.infer<typeof adminEggRepositoryEggSchema>>({
    queryKey: selectedEggRepositoryUuid
      ? queryKeys.admin.eggRepositories.eggs(selectedEggRepositoryUuid)
      : queryKeys.admin.eggRepositories.eggsUnscoped(),
    fetcher: (page, search) =>
      selectedEggRepositoryUuid
        ? getEggRepositoryEggs(selectedEggRepositoryUuid, page, search)
        : Promise.resolve(getEmptyPaginationSet()),
    defaultSearchValue: contextEgg?.eggRepositoryEgg?.name,
    deps: [selectedEggRepositoryUuid],
  });

  const { data: eggCounts } = useResource({
    queryKey: queryKeys.admin.eggs.counts(),
    queryFn: getEggCounts,
    enabled: !!contextEgg,
    silent: true,
  });
  const eggServers = contextEgg ? (eggCounts?.[contextEgg.uuid]?.nestEggServers ?? 0) : 0;

  const doExport = (format: 'calagopus' | 'pterodactyl', fileType: ResourceExportFormat) => {
    if (!contextEgg) return;

    setLoading(true);

    exportEgg(contextNest.uuid, contextEgg.uuid)
      .then((exported) => {
        const data = format === 'pterodactyl' ? toPterodactylEgg(exported) : exported;

        addToast(t('pages.admin.nests.tabs.eggs.page.tabs.general.page.toast.exported', {}), 'success');
        downloadExportFile(data, `egg-${contextEgg!.uuid}`, fileType);
      })
      .catch((msg) => {
        addToast(httpErrorToHuman(msg), 'error');
      })
      .finally(() => setLoading(false));
  };

  const applyEggUpdate = () => {
    if (!contextEgg) return;

    addToast(t('pages.admin.nests.tabs.eggs.page.tabs.general.page.toast.updated', {}), 'success');
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.nests.eggs(contextNest.uuid) });
    queryClient.invalidateQueries({ queryKey: queryKeys.admin.eggs.list() });

    return trackActivity(getEgg(contextNest.uuid, contextEgg.uuid))
      .then((egg) => {
        const values = eggToFormValues(egg);
        form.resetDirty({ ...form.getValues(), ...values });
        form.setValues(values);
        queryClient.setQueryData(queryKeys.admin.eggs.detail(contextEgg.uuid), egg);
      })
      .catch((msg) => {
        addToast(httpErrorToHuman(msg), 'error');
      });
  };

  const doRepositoryUpdate = () => {
    if (!contextEgg) return;

    setLoading(true);

    updateEggUsingRepository(contextNest.uuid, contextEgg!.uuid)
      .then(applyEggUpdate)
      .catch((msg) => {
        addToast(httpErrorToHuman(msg), 'error');
      })
      .finally(() => setLoading(false));
  };

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    event.target.value = '';

    setLoading(true);

    let data: object;
    try {
      data = parseStructuredDocument(await file.text()) as object;
    } catch (err) {
      addToast(t('pages.admin.nests.tabs.eggs.page.toast.parseFailed', { error: String(err) }), 'error');
      setLoading(false);
      return;
    }

    updateEggUsingImport(contextNest.uuid, contextEgg!.uuid, data)
      .then(applyEggUpdate)
      .catch((msg) => {
        addToast(httpErrorToHuman(msg), 'error');
      })
      .finally(() => setLoading(false));
  };

  return (
    <AdminContentContainer
      title={
        contextEgg
          ? t('pages.admin.nests.tabs.eggs.page.tabs.general.page.titleUpdate', {})
          : t('pages.admin.nests.tabs.eggs.page.tabs.general.page.titleCreate', {})
      }
      fullscreen={!!contextEgg}
      hideTitleComponent
    >
      {contextEgg && (
        <EggMoveModal
          opened={openModal === 'move'}
          onClose={() => setOpenModal(null)}
          nest={contextNest}
          eggs={[contextEgg]}
        />
      )}
      {contextEgg && (
        <EggDuplicateModal
          opened={openModal === 'duplicate'}
          onClose={() => setOpenModal(null)}
          nest={contextNest}
          egg={contextEgg}
        />
      )}
      {contextEgg && (
        <EggUpdateUrlModal
          opened={openModal === 'updateUrl'}
          onClose={() => setOpenModal(null)}
          nest={contextNest}
          egg={contextEgg}
          onUpdated={applyEggUpdate}
        />
      )}
      <ConfirmationModal
        opened={openModal === 'delete'}
        onClose={() => setOpenModal(null)}
        title={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.modal.delete.title', {})}
        confirm={t('common.button.delete', {})}
        onConfirmed={doDelete}
      >
        {t('common.modal.delete.content', {
          name: form.getValues().name,
        }).md()}
      </ConfirmationModal>

      <form
        onSubmit={form.onSubmit(() =>
          doCreateOrUpdate(false, queryKeys.admin.nests.eggs(contextNest.uuid), queryKeys.admin.eggs.all()),
        )}
      >
        <Stack>
          <Group grow>
            <TextInput
              withAsterisk
              label={t('common.form.author', {})}
              key={form.key('author')}
              {...form.getInputProps('author')}
            />
            <TextInput
              withAsterisk
              label={t('common.form.name', {})}
              key={form.key('name')}
              {...form.getInputProps('name')}
            />
          </Group>

          <TextArea
            label={t('common.form.description', {})}
            rows={3}
            key={form.key('description')}
            {...form.getInputProps('description')}
          />

          <Group grow>
            <Select
              label={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.form.eggRepository', {})}
              value={selectedEggRepositoryUuid}
              onChange={(value) => {
                setSelectedEggRepositoryUuid(value ?? '');
                form.setFieldValue('eggRepositoryEggUuid', null);
              }}
              data={eggRepositories.items.map((eggRepository) => ({
                label: eggRepository.name,
                value: eggRepository.uuid,
              }))}
              searchable
              searchValue={eggRepositories.search}
              onSearchChange={eggRepositories.setSearch}
              infiniteScroll={eggRepositories.infiniteScroll}
              loading={eggRepositories.loading}
            />
            <Select
              label={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.form.eggRepositoryEgg', {})}
              placeholder={t('common.none', {})}
              disabled={!selectedEggRepositoryUuid}
              data={eggRepositoryEggs.items.map((eggRepositoryEgg) => ({
                label: eggRepositoryEgg.exportedEgg.name,
                value: eggRepositoryEgg.uuid,
              }))}
              searchable
              allowDeselect
              clearable
              searchValue={eggRepositoryEggs.search}
              onSearchChange={eggRepositoryEggs.setSearch}
              infiniteScroll={eggRepositoryEggs.infiniteScroll}
              loading={eggRepositoryEggs.loading}
              key={form.key('eggRepositoryEggUuid')}
              {...form.getInputProps('eggRepositoryEggUuid')}
            />
          </Group>

          <TitleCard
            title={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.card.startupConfiguration', {})}
            icon={<FontAwesomeIcon icon={faPlay} size='sm' />}
          >
            <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
              <TagsInput
                withAsterisk
                label={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.form.startupDone', {})}
                description={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.form.startupDoneDescription', {})}
                key={form.key('configStartup.done')}
                {...form.getInputProps('configStartup.done')}
              />

              <Switch
                label={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.form.stripAnsi', {})}
                description={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.form.stripAnsiDescription', {})}
                key={form.key('configStartup.stripAnsi')}
                {...form.getInputProps('configStartup.stripAnsi', {
                  type: 'checkbox',
                })}
              />
            </div>
          </TitleCard>

          <EggStopConfigEditor form={form} />

          <EggCrashDetectionEditor form={form} />

          <EggConfigFilesEditor form={form} />

          <MultiKeyValueInput
            label={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.form.startupCommands', {})}
            withAsterisk
            options={form.getValues().startupCommands}
            onChange={(e) => form.setFieldValue('startupCommands', e)}
          />

          <Group grow>
            <Switch
              label={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.form.forceOutgoingIp', {})}
              key={form.key('forceOutgoingIp')}
              {...form.getInputProps('forceOutgoingIp', { type: 'checkbox' })}
            />
            <Switch
              label={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.form.separatePort', {})}
              description={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.form.separatePortDescription', {})}
              key={form.key('separatePort')}
              {...form.getInputProps('separatePort', { type: 'checkbox' })}
            />
          </Group>

          <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
            <TagsInput
              label={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.form.features', {})}
              placeholder={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.form.featurePlaceholder', {})}
              key={form.key('features')}
              {...form.getInputProps('features')}
            />
            <TagsInput
              label={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.form.fileDenylist', {})}
              key={form.key('fileDenylist')}
              {...form.getInputProps('fileDenylist')}
            />
          </div>

          <MultiKeyValueInput
            label={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.form.dockerImages', {})}
            withAsterisk
            options={form.getValues().dockerImages}
            onChange={(e) => form.setFieldValue('dockerImages', e)}
          />
        </Stack>

        <Group mt='md'>
          <AdminCan action={contextEgg ? 'eggs.update' : 'eggs.create'} cantSave>
            <Button type='submit' disabled={!isValid} loading={loading}>
              {t('common.button.save', {})}
            </Button>
            {contextEgg && (
              <EggUpdateFromMenu
                hasEggRepositoryEgg={!!contextEgg.eggRepositoryEgg}
                loading={loading}
                onFromUrl={() => setOpenModal('updateUrl')}
                onFromRepository={doRepositoryUpdate}
                onFileUpload={handleFileUpload}
              />
            )}
          </AdminCan>
          {contextEgg && <EggExportMenu loading={loading} onExport={doExport} />}
          {contextEgg && (
            <AdminCan action='eggs.update'>
              <Button variant='outline' onClick={() => setOpenModal('move')} loading={loading}>
                {t('common.button.move', {})}
              </Button>
            </AdminCan>
          )}
          {contextEgg && (
            <AdminCan action='eggs.create'>
              <Button variant='default' onClick={() => setOpenModal('duplicate')} loading={loading}>
                {t('common.button.duplicate', {})}
              </Button>
            </AdminCan>
          )}
          {contextEgg && (
            <AdminCan action='eggs.delete' cantDelete>
              <ConditionalTooltip
                enabled={eggServers > 0}
                label={t('pages.admin.nests.tabs.eggs.page.tabs.general.page.tooltip.deleteBlocked', {
                  items: tItem('server', eggServers),
                })}
              >
                <Button color='red' onClick={() => setOpenModal('delete')} loading={loading} disabled={eggServers > 0}>
                  {t('common.button.delete', {})}
                </Button>
              </ConditionalTooltip>
            </AdminCan>
          )}
        </Group>
      </form>
    </AdminContentContainer>
  );
}
