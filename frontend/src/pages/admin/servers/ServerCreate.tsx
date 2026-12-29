import {
  faAddressCard,
  faDownload,
  faEgg,
  faIcons,
  faInfoCircle,
  faNetworkWired,
  faPlay,
  faStopwatch,
  faWrench,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useMemo, useRef, useState } from 'react';
import { z } from 'zod';
import type { FieldActionTargets } from '@/lib/fieldActions.ts';
import getBackupConfigurations from '@/api/admin/backup-configurations/getBackupConfigurations.ts';
import searchEggs, { adminEggWithNestSchema } from '@/api/admin/eggs/searchEggs.ts';
import getLocations from '@/api/admin/locations/getLocations.ts';
import getEggVariables from '@/api/admin/nests/eggs/variables/getEggVariables.ts';
import getNests from '@/api/admin/nests/getNests.ts';
import getAvailableNodeAllocations from '@/api/admin/nodes/allocations/getAvailableNodeAllocations.ts';
import getNodes from '@/api/admin/nodes/getNodes.ts';
import createServer from '@/api/admin/servers/createServer.ts';
import deployServer from '@/api/admin/servers/deployServer.ts';
import getUsers from '@/api/admin/users/getUsers.ts';
import { getEmptyPaginationSet, httpErrorToHuman } from '@/api/axios.ts';
import Button from '@/elements/buttons/Button.tsx';
import { AdminCan } from '@/elements/Can.tsx';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import TitleCard from '@/elements/data-display/TitleCard.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import EmptyState from '@/elements/feedback/EmptyState.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import { AdvancedModeToggle, FormEngine, useAdvancedMode, useFormEngine } from '@/elements/form-engine/index.ts';
import MultiSelect from '@/elements/input/MultiSelect.tsx';
import Select from '@/elements/input/Select.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import VariableContainer from '@/elements/VariableContainer.tsx';
import { getExcludedVariables } from '@/lib/domain/eggVariableRules.ts';
import { formatAllocation } from '@/lib/domain/server.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useRuleValidator } from '@/lib/ruleValidator.ts';
import { adminBackupConfigurationSchema } from '@/lib/schemas/admin/backupConfigurations.ts';
import { adminEggVariableSchema } from '@/lib/schemas/admin/eggs.ts';
import { adminLocationSchema } from '@/lib/schemas/admin/locations.ts';
import { adminNestSchema } from '@/lib/schemas/admin/nests.ts';
import { adminNodeAllocationSchema, adminNodeSchema } from '@/lib/schemas/admin/nodes.ts';
import { AdminServer, adminServerCreateFormSchema } from '@/lib/schemas/admin/servers.ts';
import { fullUserSchema } from '@/lib/schemas/user.ts';
import EggRepositoryCatalogModal from '@/pages/admin/egg-repositories/eggs/modals/EggRepositoryCatalogModal.tsx';
import NoAvailableAllocationsAlert from '@/pages/admin/nodes/allocations/NoAvailableAllocationsAlert.tsx';
import { useFormDraft } from '@/plugins/form/useFormDraft.ts';
import { useInfiniteSearchableResource } from '@/plugins/resource/useInfiniteSearchableResource.ts';
import { useResourceForm } from '@/plugins/resource/useResourceForm.ts';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { serverCreateEmptyFormValues, useServerFormFields } from './serverFormValues.tsx';

type ServerCreateFormValues = z.infer<typeof adminServerCreateFormSchema>;

export default function ServerCreate() {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const canReadNodes = useAdminCan('nodes.read');
  const canReadNodeAllocations = useAdminCan('nodes.allocations');
  const canReadLocations = useAdminCan('locations.read');
  const canReadUsers = useAdminCan('users.read');
  const canReadNests = useAdminCan('nests.read');
  const canReadEggs = useAdminCan('eggs.read');
  const canReadBackupConfigurations = useAdminCan('backup-configurations.read');

  const [isValid, setIsValid] = useState(false);
  const [openModal, setOpenModal] = useState<'confirm-no-allocation' | null>(null);
  const [confirmStay, setConfirmStay] = useState(false);

  const form = useFormEngine<ServerCreateFormValues>('admin.servers.create', {
    schema: adminServerCreateFormSchema.unwrap(),
    mode: 'uncontrolled',
    initialValues: serverCreateEmptyFormValues,
    onValuesChange: () => {
      setIsValid(form.isValid());
      syncDraft();
    },
  });
  const syncDraft = useFormDraft(form, 'create');
  const staying = useRef(false);

  const { loading, doCreateOrUpdate } = useResourceForm<ServerCreateFormValues, AdminServer>({
    form,
    createFn: () => {
      const values = form.getTransformedValues();

      return (
        values.deployment ? deployServer({ ...values, deployment: values.deployment }) : createServer(values)
      ).then((server) => {
        if (!staying.current) {
          form.setInitialValues(form.getValues());
          syncDraft();
        }
        return server;
      });
    },
    doUpdate: false,
    basePath: '/admin/servers',
    resourceName: t('pages.admin.servers.resourceName', {}),
    toResetOnStay: ['allocationUuid', 'allocationUuids'],
  });

  const doSave = (stay: boolean) => {
    if (!form.getValues().deployment && !form.getValues().allocationUuid) {
      setConfirmStay(stay);
      setOpenModal('confirm-no-allocation');
    } else {
      doCreate(stay);
    }
  };

  const [eggVariablesLoading, setEggVariablesLoading] = useState(false);
  const [selectedNestUuid, setSelectedNestUuid] = useState<string | null>('');
  const [eggVariables, setEggVariables] = useState<z.infer<typeof adminEggVariableSchema>[]>([]);
  const [catalogOpen, setCatalogOpen] = useState(false);

  const [selectedEggUuid, setSelectedEggUuid] = useState('');
  const [selectedNodeUuid, setSelectedNodeUuid] = useState('');
  const [deploying, setDeploying] = useState(false);
  const [variableValues, setVariableValues] = useState<ServerCreateFormValues['variables']>([]);
  const eggsWithNestsRef = useRef<z.infer<typeof adminEggWithNestSchema>[]>([]);
  form.watch('eggUuid', ({ value }) => {
    setSelectedEggUuid(value);

    const item = eggsWithNestsRef.current.find((item) => item.egg.uuid === value);
    if (item) {
      setSelectedNestUuid(item.nest.uuid);
    }
  });
  form.watch('nodeUuid', ({ value, previousValue }) => {
    setSelectedNodeUuid(value);

    if (previousValue) {
      form.setFieldValue('allocationUuid', null);
      form.setFieldValue('allocationUuids', []);
      availablePrimaryAllocations.setSearch('');
      availableAllocations.setSearch('');
    }
  });
  form.watch('deployment', ({ value }) => setDeploying(!!value));
  form.watch('variables', ({ value }) => setVariableValues(value));
  const ruleValidator = useRuleValidator();

  const ruleVariables = eggVariables.map((variable) => ({
    envVariable: variable.envVariable,
    rules: variable.rules,
    value: variableValues.find((v) => v.envVariable === variable.envVariable)?.value ?? variable.defaultValue ?? '',
  }));
  const variableValidation = ruleValidator?.validate(ruleVariables);
  const excludedVariables = variableValidation?.excluded ?? getExcludedVariables(ruleVariables);

  const [advanced] = useAdvancedMode();
  useEffect(() => {
    if (!advanced && form.getValues().deployment) {
      form.setFieldValue('deployment', null);
    }
  }, [advanced]);

  const nodes = useInfiniteSearchableResource<z.infer<typeof adminNodeSchema>>({
    queryKey: queryKeys.admin.nodes.all(),
    fetcher: (page, search) => getNodes(page, search),
    canRequest: canReadNodes,
  });
  const locations = useInfiniteSearchableResource<z.infer<typeof adminLocationSchema>>({
    queryKey: queryKeys.admin.locations.all(),
    fetcher: (page, search) => getLocations(page, search),
    canRequest: canReadLocations,
  });
  const users = useInfiniteSearchableResource<z.infer<typeof fullUserSchema>>({
    queryKey: queryKeys.admin.users.all(),
    fetcher: (page, search) => getUsers(page, search),
    canRequest: canReadUsers,
  });
  const nests = useInfiniteSearchableResource<z.infer<typeof adminNestSchema>>({
    queryKey: queryKeys.admin.nests.all(),
    fetcher: (page, search) => getNests(page, search),
    canRequest: canReadNests,
  });
  const eggsWithNests = useInfiniteSearchableResource<z.infer<typeof adminEggWithNestSchema>>({
    queryKey: queryKeys.admin.eggs.list(selectedNestUuid),
    fetcher: (page, search) => searchEggs(selectedNestUuid || null, page, search),
    canRequest: canReadEggs,
  });
  useEffect(() => {
    eggsWithNestsRef.current = eggsWithNests.items;
  }, [eggsWithNests.items]);
  const eggs = useMemo(
    () => ({
      items: eggsWithNests.items.map((item) => item.egg),
      loading: eggsWithNests.loading,
      search: eggsWithNests.search,
      setSearch: eggsWithNests.setSearch,
      infiniteScroll: eggsWithNests.infiniteScroll,
    }),
    [
      eggsWithNests.items,
      eggsWithNests.loading,
      eggsWithNests.search,
      eggsWithNests.setSearch,
      eggsWithNests.infiniteScroll,
    ],
  );
  const eggNests = useMemo(
    () => new Map(eggsWithNests.items.map((item) => [item.egg.uuid, item.nest])),
    [eggsWithNests.items],
  );
  const noEggsInstalled =
    canReadEggs &&
    !eggsWithNests.loading &&
    eggsWithNests.items.length === 0 &&
    !eggsWithNests.search &&
    !selectedNestUuid;

  const onEggInstalled = ({ egg, nest }: FieldActionTargets['admin.servers.egg']) => {
    setSelectedNestUuid(nest.uuid);
    eggsWithNests.setSearch(egg.name);
    form.setFieldValue('eggUuid', egg.uuid);
    form.setFieldValue('image', Object.values(egg.dockerImages)[0] ?? '');
    form.setFieldValue('startup', egg.startupCommands['Default'] || Object.values(egg.startupCommands)[0] || '');
  };
  const availablePrimaryAllocations = useInfiniteSearchableResource<z.infer<typeof adminNodeAllocationSchema>>({
    queryKey: selectedNodeUuid
      ? queryKeys.admin.nodes.availableAllocations(selectedNodeUuid)
      : ['admin', 'nodes', 'primary-allocations'],
    fetcher: (page, search) =>
      selectedNodeUuid
        ? getAvailableNodeAllocations(selectedNodeUuid, page, search)
        : Promise.resolve(getEmptyPaginationSet()),
    deps: [selectedNodeUuid],
    canRequest: canReadNodes && canReadNodeAllocations,
  });
  const availableAllocations = useInfiniteSearchableResource<z.infer<typeof adminNodeAllocationSchema>>({
    queryKey: selectedNodeUuid
      ? queryKeys.admin.nodes.availableAllocations(selectedNodeUuid)
      : ['admin', 'nodes', 'allocations'],
    fetcher: (page, search) =>
      selectedNodeUuid
        ? getAvailableNodeAllocations(selectedNodeUuid, page, search)
        : Promise.resolve(getEmptyPaginationSet()),
    deps: [selectedNodeUuid],
    canRequest: canReadNodes && canReadNodeAllocations,
  });
  const noAvailableAllocations =
    !!selectedNodeUuid &&
    canReadNodes &&
    canReadNodeAllocations &&
    !availablePrimaryAllocations.loading &&
    availablePrimaryAllocations.items.length === 0 &&
    !availablePrimaryAllocations.search;

  const doCreate = (stay: boolean) => {
    staying.current = stay;
    doCreateOrUpdate(
      stay,
      queryKeys.admin.servers.all(),
      ...(selectedNodeUuid && !deploying
        ? [queryKeys.admin.nodes.allocations(selectedNodeUuid), queryKeys.admin.nodes.servers(selectedNodeUuid)]
        : []),
    );
  };

  const backupConfigurations = useInfiniteSearchableResource<z.infer<typeof adminBackupConfigurationSchema>>({
    queryKey: queryKeys.admin.backupConfigurations.all(),
    fetcher: (page, search) => getBackupConfigurations(page, search),
    canRequest: canReadBackupConfigurations,
  });

  const eggImages = eggs.items.find((egg) => egg.uuid === selectedEggUuid)?.dockerImages || {};

  useEffect(() => {
    if (!selectedNestUuid || !selectedEggUuid) {
      return;
    }

    let stale = false;

    setEggVariables([]);
    setEggVariablesLoading(true);
    getEggVariables(selectedNestUuid, selectedEggUuid)
      .then((variables) => {
        if (!stale) setEggVariables(variables);
      })
      .catch((err) => {
        if (!stale) addToast(httpErrorToHuman(err), 'error');
      })
      .finally(() => {
        if (!stale) setEggVariablesLoading(false);
      });

    return () => {
      stale = true;
    };
  }, [selectedNestUuid, selectedEggUuid]);

  const { basicInfoFields, serverAssignmentFields, resourceLimitsFields, serverConfigFields, featureLimitsFields } =
    useServerFormFields<ServerCreateFormValues>({
      mode: 'create',
      form,
      nodes,
      users,
      nests,
      eggs,
      backupConfigurations,
      canReadNodes,
      canReadUsers,
      canReadNests,
      canReadEggs,
      canReadBackupConfigurations,
      selectedNestUuid,
      setSelectedNestUuid,
      eggImages,
      nodeUuid: selectedNodeUuid,
      eggNests,
      eggInstall: { onClick: () => setCatalogOpen(true), onSelect: onEggInstalled },
      locations,
      deploying,
    });

  return (
    <AdminContentContainer
      title={t('pages.admin.servers.tabs.general.page.titleCreate', {})}
      titleOrder={2}
      registry={window.extensionContext.extensionRegistry.pages.admin.servers.create.container}
      contentRight={<AdvancedModeToggle />}
    >
      <ConfirmationModal
        opened={openModal === 'confirm-no-allocation'}
        onClose={() => setOpenModal(null)}
        title={t('pages.admin.servers.tabs.general.page.modal.confirmNoAllocation.title', {})}
        confirm={t('pages.admin.servers.tabs.general.page.modal.confirmNoAllocation.button.confirm', {})}
        onConfirmed={() => {
          setOpenModal(null);
          doCreate(confirmStay);
        }}
      >
        {t('pages.admin.servers.tabs.general.page.modal.confirmNoAllocation.content', {})}
      </ConfirmationModal>

      <EggRepositoryCatalogModal
        opened={catalogOpen}
        onClose={() => setCatalogOpen(false)}
        confirmLabel={t('pages.admin.eggRepositories.tabs.eggs.page.modal.catalog.buttonSelect', {})}
        onInstalled={onEggInstalled}
      />

      <form onSubmit={form.onSubmit(() => doSave(false))}>
        <Stack mt='16'>
          {noEggsInstalled && (
            <EmptyState
              icon={faEgg}
              title={t('pages.admin.servers.tabs.general.page.empty.noEggs.title', {})}
              description={t('pages.admin.servers.tabs.general.page.empty.noEggs.description', {})}
            >
              <AdminCan action={['eggs.create', 'egg-repositories.read']}>
                <Button leftSection={<FontAwesomeIcon icon={faDownload} />} onClick={() => setCatalogOpen(true)}>
                  {t('pages.admin.servers.tabs.general.page.empty.noEggs.button', {})}
                </Button>
              </AdminCan>
            </EmptyState>
          )}

          <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
            <TitleCard title={t('pages.admin.servers.tabs.general.page.card.basicInformation', {})} icon={faInfoCircle}>
              <FormEngine form={form} fields={basicInfoFields} />
            </TitleCard>

            <TitleCard
              title={t('pages.admin.servers.tabs.general.page.card.serverAssignment', {})}
              icon={faAddressCard}
            >
              <FormEngine form={form} fields={serverAssignmentFields} />
            </TitleCard>

            <TitleCard title={t('pages.admin.servers.tabs.general.page.card.resourceLimits', {})} icon={faStopwatch}>
              <FormEngine form={form} fields={resourceLimitsFields} />
            </TitleCard>

            <TitleCard title={t('pages.admin.servers.tabs.general.page.card.serverConfiguration', {})} icon={faWrench}>
              <FormEngine form={form} fields={serverConfigFields} />
            </TitleCard>

            <TitleCard title={t('pages.admin.servers.tabs.general.page.card.featureLimits', {})} icon={faIcons}>
              <FormEngine form={form} fields={featureLimitsFields} />
            </TitleCard>

            <TitleCard title={t('pages.admin.servers.tabs.general.page.card.allocations', {})} icon={faNetworkWired}>
              {deploying ? (
                <Alert>{t('pages.admin.servers.tabs.general.page.alert.deploymentAllocations', {})}</Alert>
              ) : (
                <>
                  {noAvailableAllocations && (
                    <NoAvailableAllocationsAlert className='mb-4' nodeUuid={selectedNodeUuid} />
                  )}
                  <div className='grid grid-cols-1 md:grid-cols-2 gap-4'>
                    <Select
                      label={t('common.form.primaryAllocation', {})}
                      disabled={!selectedNodeUuid}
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
                      loading={availablePrimaryAllocations.loading}
                      allowDeselect
                      key={form.key('allocationUuid')}
                      {...form.getInputProps('allocationUuid')}
                    />
                    <MultiSelect
                      label={t('common.form.additionalAllocations', {})}
                      disabled={!selectedNodeUuid}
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
                      loading={availableAllocations.loading}
                      key={form.key('allocationUuids')}
                      {...form.getInputProps('allocationUuids')}
                    />
                  </div>
                </>
              )}
            </TitleCard>

            <TitleCard
              title={t('pages.admin.servers.tabs.general.page.card.variables', {})}
              icon={faPlay}
              className='col-span-full'
            >
              <Stack>
                {!selectedNestUuid || !selectedEggUuid ? (
                  <Alert>{t('pages.admin.servers.tabs.general.page.alert.selectEggForVariables', {})}</Alert>
                ) : eggVariablesLoading ? (
                  <Spinner.Centered />
                ) : (
                  <div className='grid grid-cols-1 xl:grid-cols-2 gap-4'>
                    {eggVariables
                      .filter((variable) => !excludedVariables.has(variable.envVariable))
                      .map((variable) => (
                        <VariableContainer
                          key={variable.envVariable}
                          variable={{
                            ...variable,
                            value: '',
                            isEditable: variable.userEditable,
                          }}
                          loading={loading}
                          overrideReadonly
                          value={
                            form.getValues().variables.find((v) => v.envVariable === variable.envVariable)?.value ??
                            variable.defaultValue ??
                            ''
                          }
                          error={
                            variableValues.some((v) => v.envVariable === variable.envVariable)
                              ? variableValidation?.errors[variable.envVariable]
                              : undefined
                          }
                          setValue={(value) =>
                            form.setFieldValue('variables', (prev) => [
                              ...prev.filter((v) => v.envVariable !== variable.envVariable),
                              { envVariable: variable.envVariable, value },
                            ])
                          }
                        />
                      ))}
                  </div>
                )}
              </Stack>
            </TitleCard>
          </div>

          <Group>
            <AdminCan action='servers.create' cantSave>
              <Button type='submit' disabled={!isValid} loading={loading}>
                {t('common.button.save', {})}
              </Button>
              <Button onClick={() => doSave(true)} disabled={!isValid} loading={loading}>
                {t('common.button.saveAndStay', {})}
              </Button>
            </AdminCan>
          </Group>
        </Stack>
      </form>
    </AdminContentContainer>
  );
}
