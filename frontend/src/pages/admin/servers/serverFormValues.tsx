import { UseFormReturnType } from '@mantine/form';
import { useQueries } from '@tanstack/react-query';
import { useMemo } from 'react';
import { z } from 'zod';
import type { FieldDef } from '@/elements/form-engine/index.ts';
import type { FieldActionTargets } from '@/lib/fieldActions.ts';
import getNodeBandwidth from '@/api/admin/nodes/getNodeBandwidth.ts';
import getNodeConfig from '@/api/admin/nodes/getNodeConfig.ts';
import getNodeSystemDirect from '@/api/admin/nodes/system/getNodeSystemDirect.ts';
import FieldActions from '@/elements/input/FieldActions.tsx';
import MultiKeyValueInput from '@/elements/input/MultiKeyValueInput.tsx';
import Select from '@/elements/input/Select.tsx';
import TextArea from '@/elements/input/TextArea.tsx';
import SegmentedControl from '@/elements/layout/SegmentedControl.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { adminBackupConfigurationSchema } from '@/lib/schemas/admin/backupConfigurations.ts';
import { adminEggSchema } from '@/lib/schemas/admin/eggs.ts';
import { adminLocationSchema } from '@/lib/schemas/admin/locations.ts';
import { adminNestSchema } from '@/lib/schemas/admin/nests.ts';
import { adminNodeSchema } from '@/lib/schemas/admin/nodes.ts';
import {
  AdminServer,
  AdminServerCreateForm,
  AdminServerDeploy,
  AdminServerUpdateForm,
} from '@/lib/schemas/admin/servers.ts';
import { fullUserSchema } from '@/lib/schemas/user.ts';
import { useInfiniteSearchableResource } from '@/plugins/resource/useInfiniteSearchableResource.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { eggInstallAction } from './eggInstallAction.ts';
import { ownerCreateAction } from './ownerCreateAction.tsx';

type TFunc = ReturnType<typeof useTranslations>['t'];
type ServerCreateFormValues = AdminServerCreateForm;
type ServerUpdateFormValues = AdminServerUpdateForm;
type SearchableResource<T> = ReturnType<typeof useInfiniteSearchableResource<T>>;
type EggsResource = Pick<
  SearchableResource<z.infer<typeof adminEggSchema>>,
  'items' | 'loading' | 'search' | 'setSearch' | 'infiniteScroll'
>;

interface EggInstallOptions {
  onClick: () => void;
  onSelect: (item: FieldActionTargets['admin.servers.egg']) => void;
}

export type ServerFormMode = 'create' | 'update';

const baseServerFormValues = {
  ownerUuid: '',
  eggUuid: '',
  backupConfigurationUuid: null,
  externalId: null,
  name: '',
  description: null,
  limits: {
    cpu: 100,
    memory: 1024,
    memoryOverhead: 0,
    swap: 0,
    disk: 10240,
    ioWeight: null,
    bandwidth: { upload: 0, download: 0 },
  },
  pinnedCpus: [],
  startup: '',
  image: '',
  labels: {},
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  hugepagesPassthroughEnabled: false,
  kvmPassthroughEnabled: false,
  featureLimits: {
    allocations: 5,
    databases: 5,
    backups: 5,
    schedules: 5,
  },
} satisfies Partial<ServerCreateFormValues> & Partial<ServerUpdateFormValues>;

export const serverCreateEmptyFormValues: ServerCreateFormValues = {
  ...baseServerFormValues,
  startOnCompletion: true,
  skipInstaller: false,
  nodeUuid: '',
  allocationUuid: null,
  allocationUuids: [],
  variables: [],
  deployment: null,
};

export const serverDeploymentDefaultValues: AdminServerDeploy['deployment'] = {
  locationUuids: [],
  allowOverallocation: false,
  suspensionPenalty: 0.5,
  randomness: 0.5,
};

export const serverUpdateEmptyFormValues: ServerUpdateFormValues = {
  ...baseServerFormValues,
  nestUuid: '',
};

export const serverToFormValues = (server: AdminServer): Partial<ServerUpdateFormValues> => ({
  ownerUuid: server.owner.uuid,
  nestUuid: server.nest.uuid,
  eggUuid: server.egg.uuid,
  backupConfigurationUuid: server.backupConfiguration?.uuid ?? null,
  externalId: server.externalId,
  name: server.name,
  description: server.description,
  limits: server.limits,
  pinnedCpus: server.pinnedCpus,
  startup: server.startup,
  image: server.image,
  labels: server.labels,
  timezone: server.timezone,
  hugepagesPassthroughEnabled: server.hugepagesPassthroughEnabled,
  kvmPassthroughEnabled: server.kvmPassthroughEnabled,
  featureLimits: server.featureLimits,
});

interface ServerEggAssignmentFormValues extends Record<string, unknown> {
  eggUuid: string;
  startup: string;
}

function applyEggDefaults<T extends ServerEggAssignmentFormValues>(
  form: UseFormReturnType<T>,
  eggs: EggsResource,
  eggUuid: string | null,
) {
  const egg = eggs.items.find((e) => e.uuid === eggUuid);
  if (!egg) {
    return;
  }

  const saved = form.getInitialValues();
  const isSavedEgg = saved.eggUuid === eggUuid;

  form.setFieldValue('image', (isSavedEgg ? saved.image : (Object.values(egg.dockerImages)[0] ?? '')) as never);
  form.setFieldValue(
    'startup',
    (isSavedEgg
      ? saved.startup
      : egg.startupCommands['Default'] || Object.values(egg.startupCommands)[0] || '') as never,
  );
}

function buildBasicInfoFields<T extends Record<string, unknown>>(t: TFunc): FieldDef<T>[] {
  return [
    {
      type: 'text',
      name: 'name',
      label: t('common.form.serverName', {}),
      required: true,
      props: { placeholder: t('pages.admin.servers.tabs.general.page.form.serverNamePlaceholder', {}) },
    },
    {
      type: 'text',
      name: 'externalId',
      label: t('common.form.externalId', {}),
      props: { placeholder: t('pages.admin.servers.tabs.general.page.form.externalIdPlaceholder', {}) },
    },
    {
      type: 'textarea',
      name: 'description',
      label: t('common.form.description', {}),
      colSpan: 'full',
      rows: 3,
      props: { placeholder: t('pages.admin.servers.tabs.general.page.form.descriptionPlaceholder', {}) },
    },
  ];
}

function buildFeatureLimitsFields<T extends Record<string, unknown>>(t: TFunc): FieldDef<T>[] {
  return [
    {
      type: 'number',
      name: 'featureLimits.allocations',
      label: t('pages.admin.servers.tabs.general.page.form.allocationsLimit', {}),
      required: true,
      props: { placeholder: '0', min: 0 },
    },
    {
      type: 'number',
      name: 'featureLimits.databases',
      label: t('pages.admin.servers.tabs.general.page.form.databasesLimit', {}),
      required: true,
      props: { placeholder: '0', min: 0 },
    },
    {
      type: 'number',
      name: 'featureLimits.backups',
      label: t('pages.admin.servers.tabs.general.page.form.backupsLimit', {}),
      required: true,
      props: { placeholder: '0', min: 0 },
    },
    {
      type: 'number',
      name: 'featureLimits.schedules',
      label: t('pages.admin.servers.tabs.general.page.form.schedulesLimit', {}),
      required: true,
      props: { placeholder: '0', min: 0 },
    },
  ];
}

function buildResourceLimitsFields<T extends Record<string, unknown>>(
  t: TFunc,
  {
    swapAdvanced,
    bandwidth,
  }: { swapAdvanced?: boolean; bandwidth?: { enabled: boolean; ready: boolean; reason: string | null } } = {},
): FieldDef<T>[] {
  const bandwidthDescription =
    !bandwidth || (bandwidth.enabled && bandwidth.ready)
      ? t('common.form.unlimitedHint', {})
      : bandwidth.ready
        ? t('pages.admin.servers.tabs.general.page.form.bandwidth.disabled', {})
        : (bandwidth.reason ?? t('pages.admin.servers.tabs.general.page.form.bandwidth.unavailable', {}));

  return [
    {
      type: 'number',
      name: 'limits.cpu',
      label: t('pages.admin.servers.tabs.general.page.form.cpuLimit', {}),
      required: true,
      description: t('pages.admin.servers.tabs.general.page.form.cpuLimitDescription', {}),
      tooltip: t('pages.admin.servers.tabs.general.page.form.cpuLimitTooltip', {}),
      props: { placeholder: '100', min: 0 },
    },
    {
      type: 'size',
      name: 'limits.swap',
      label: t('pages.admin.servers.tabs.general.page.form.swap', {}),
      required: true,
      description: t('pages.admin.servers.tabs.general.page.form.swapDescription', {}),
      tooltip: t('pages.admin.servers.tabs.general.page.form.swapTooltip', {}),
      mode: 'mb',
      min: -1,
      advanced: swapAdvanced,
    },
    {
      type: 'size',
      name: 'limits.memory',
      label: t('common.form.memory', {}),
      required: true,
      description: t('pages.admin.servers.tabs.general.page.form.memoryDescription', {}),
      tooltip: t('common.form.unlimitedHint', {}),
      mode: 'mb',
      min: 0,
    },
    {
      type: 'size',
      name: 'limits.memoryOverhead',
      label: t('pages.admin.servers.tabs.general.page.form.memoryOverhead', {}),
      required: true,
      description: t('pages.admin.servers.tabs.general.page.form.memoryOverheadDescription', {}),
      mode: 'mb',
      min: 0,
      advanced: true,
    },
    {
      type: 'size',
      name: 'limits.disk',
      label: t('pages.admin.servers.tabs.general.page.form.diskSpace', {}),
      required: true,
      description: t('pages.admin.servers.tabs.general.page.form.diskSpaceDescription', {}),
      tooltip: t('pages.admin.servers.tabs.general.page.form.diskSpaceTooltip', {}),
      mode: 'mb',
      min: 0,
    },
    {
      type: 'number',
      name: 'limits.ioWeight',
      label: t('pages.admin.servers.tabs.general.page.form.ioWeight', {}),
      description: t('pages.admin.servers.tabs.general.page.form.ioWeightDescription', {}),
      tooltip: t('pages.admin.servers.tabs.general.page.form.ioWeightTooltip', {}),
      advanced: true,
    },
    {
      type: 'numberTags',
      name: 'pinnedCpus',
      label: t('pages.admin.servers.tabs.general.page.form.pinnedCpus', {}),
      description: t('pages.admin.servers.tabs.general.page.form.pinnedCpusDescription', {}),
      tooltip: t('pages.admin.servers.tabs.general.page.form.pinnedCpusTooltip', {}),
      placeholder: '0',
      allowReordering: false,
      advanced: true,
    },
    {
      type: 'size',
      name: 'limits.bandwidth.upload',
      label: t('pages.admin.servers.tabs.general.page.form.bandwidth.upload', {}),
      description: bandwidthDescription,
      mode: 'bps',
      min: 0,
    },
    {
      type: 'size',
      name: 'limits.bandwidth.download',
      label: t('pages.admin.servers.tabs.general.page.form.bandwidth.download', {}),
      description: bandwidthDescription,
      mode: 'bps',
      min: 0,
    },
  ];
}

function buildNestSelectField<T extends ServerEggAssignmentFormValues>(
  t: TFunc,
  {
    form,
    selectedNestUuid,
    setSelectedNestUuid,
    nests,
    canReadNests,
  }: {
    form: UseFormReturnType<T>;
    selectedNestUuid: string | null;
    setSelectedNestUuid: (uuid: string | null) => void;
    nests: SearchableResource<z.infer<typeof adminNestSchema>>;
    canReadNests: boolean;
  },
): FieldDef<T> {
  return {
    type: 'custom',
    name: '_nestSelect',
    render: () => (
      <Select
        withAsterisk
        label={t('common.form.nest', {})}
        value={selectedNestUuid}
        onChange={(value) => {
          setSelectedNestUuid(value);
          form.setFieldValue('eggUuid', '' as never);
        }}
        data={nests.items.map((nest) => ({ label: nest.name, value: nest.uuid }))}
        searchable
        searchValue={nests.search}
        onSearchChange={nests.setSearch}
        infiniteScroll={nests.infiniteScroll}
        disabled={!canReadNests}
        loading={nests.loading}
      />
    ),
  };
}

function buildStartupField<T extends ServerEggAssignmentFormValues>(
  t: TFunc,
  {
    form,
    eggs,
  }: {
    form: UseFormReturnType<T>;
    eggs: EggsResource;
  },
): FieldDef<T> {
  return {
    type: 'custom',
    name: 'startup',
    colSpan: 'full',
    render: () => {
      const startupCommands = eggs.items.find((egg) => egg.uuid === form.getValues().eggUuid)?.startupCommands || {};

      return (
        <>
          {Object.keys(startupCommands).length > 0 && (
            <Select
              label={t('pages.admin.servers.tabs.general.page.form.predefinedStartupCommands', {})}
              className='col-span-full'
              data={[
                {
                  label: t('pages.admin.servers.tabs.general.page.form.startupCommandCustom', {}),
                  value: '',
                },
                ...Object.entries(startupCommands).map(([key, value]) => ({
                  value,
                  label: key,
                })),
              ]}
              value={Object.values(startupCommands).find((value) => value === form.getValues().startup) || ''}
              onChange={(value) => form.setFieldValue('startup', (value ?? '') as never)}
            />
          )}
          <TextArea
            label={t('common.form.startupCommand', {})}
            placeholder='npm start'
            className='col-span-full'
            required
            rows={2}
            key={form.key('startup')}
            {...form.getInputProps('startup')}
          />
        </>
      );
    },
  };
}

function buildPredefinedImageField<T extends Record<string, unknown>>(
  t: TFunc,
  { form, eggImages }: { form: UseFormReturnType<T>; eggImages: Record<string, string> },
): FieldDef<T> {
  return {
    type: 'custom',
    name: '_predefinedImage',
    render: (f) => (
      <Select
        label={t('pages.admin.servers.tabs.general.page.form.predefinedDockerImages', {})}
        placeholder={t('pages.admin.servers.tabs.general.page.form.predefinedDockerImagesPlaceholder', {})}
        data={Object.entries(eggImages).map(([label, value]) => ({ label, value }))}
        allowDeselect
        clearable
        searchable
        value={
          Object.entries(eggImages).some(([, value]) => value === form.getValues().image)
            ? (form.getValues().image as string)
            : null
        }
        onChange={(value) => f.setFieldValue('image', (value || '') as never)}
      />
    ),
  };
}

interface ServerAssignmentOptions<T extends ServerEggAssignmentFormValues> {
  mode: ServerFormMode;
  form: UseFormReturnType<T>;
  nodes?: SearchableResource<z.infer<typeof adminNodeSchema>>;
  users: SearchableResource<z.infer<typeof fullUserSchema>>;
  nests: SearchableResource<z.infer<typeof adminNestSchema>>;
  eggs: EggsResource;
  backupConfigurations: SearchableResource<z.infer<typeof adminBackupConfigurationSchema>>;
  canReadNodes?: boolean;
  canReadUsers: boolean;
  canReadNests: boolean;
  canReadEggs: boolean;
  canReadBackupConfigurations: boolean;
  selectedNestUuid: string | null;
  setSelectedNestUuid: (uuid: string | null) => void;
  eggNests?: Map<string, z.infer<typeof adminNestSchema>>;
  eggInstall?: EggInstallOptions;
  unreachableNodeUuids?: Set<string>;
  nodeUuid?: string;
  locations?: SearchableResource<z.infer<typeof adminLocationSchema>>;
  deploying?: boolean;
}

/// Groups the egg options by nest so a cross-nest egg search still shows where each egg lives.
function groupEggOptions(
  eggs: z.infer<typeof adminEggSchema>[],
  eggNests: Map<string, z.infer<typeof adminNestSchema>>,
): { group: string; items: { label: string; value: string }[] }[] {
  const groups = new Map<string, { group: string; items: { label: string; value: string }[] }>();

  for (const egg of eggs) {
    const nest = eggNests.get(egg.uuid);
    const key = nest?.uuid ?? '';
    const group = groups.get(key) ?? { group: nest?.name ?? '', items: [] };
    group.items.push({ label: egg.name, value: egg.uuid });
    groups.set(key, group);
  }

  return [...groups.values()];
}

function buildServerAssignmentFields<T extends ServerEggAssignmentFormValues>(
  t: TFunc,
  opts: ServerAssignmentOptions<T>,
): FieldDef<T>[] {
  const {
    mode,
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
    eggNests,
    eggInstall,
    unreachableNodeUuids,
    nodeUuid,
    locations,
    deploying,
  } = opts;

  const deploymentModeField: FieldDef<T> = {
    type: 'custom',
    name: '_deploymentMode',
    colSpan: 'full',
    advanced: true,
    render: (f) => (
      <SegmentedControl
        fullWidth
        data={[
          { label: t('pages.admin.servers.tabs.general.page.form.deploymentModeNode', {}), value: 'node' },
          { label: t('pages.admin.servers.tabs.general.page.form.deploymentModeAutomatic', {}), value: 'automatic' },
        ]}
        value={deploying ? 'automatic' : 'node'}
        onChange={(value) =>
          f.setFieldValue('deployment', (value === 'automatic' ? serverDeploymentDefaultValues : null) as never)
        }
      />
    ),
  };

  const deploymentFields: FieldDef<T>[] = [
    {
      type: 'multiselect',
      name: 'deployment.locationUuids',
      label: t('pages.admin.servers.tabs.general.page.form.deploymentLocations', {}),
      description: t('pages.admin.servers.tabs.general.page.form.deploymentLocationsDescription', {}),
      required: true,
      options: (locations?.items ?? []).map((location) => ({ label: location.name, value: location.uuid })),
      props: {
        searchable: true,
        searchValue: locations?.search,
        onSearchChange: locations?.setSearch,
        infiniteScroll: locations?.infiniteScroll,
        filter: ({ options }) => options,
        loading: locations?.loading,
      },
    },
    {
      type: 'switch',
      name: 'deployment.allowOverallocation',
      label: t('pages.admin.servers.tabs.general.page.form.deploymentAllowOverallocation', {}),
      description: t('pages.admin.servers.tabs.general.page.form.deploymentAllowOverallocationDescription', {}),
    },
    {
      type: 'number',
      name: 'deployment.suspensionPenalty',
      label: t('pages.admin.servers.tabs.general.page.form.deploymentSuspensionPenalty', {}),
      description: t('pages.admin.servers.tabs.general.page.form.deploymentSuspensionPenaltyDescription', {}),
      advanced: true,
      props: { min: 0, max: 1, step: 0.1, decimalScale: 2 },
    },
    {
      type: 'number',
      name: 'deployment.randomness',
      label: t('pages.admin.servers.tabs.general.page.form.deploymentRandomness', {}),
      description: t('pages.admin.servers.tabs.general.page.form.deploymentRandomnessDescription', {}),
      advanced: true,
      props: { min: 0, max: 1, step: 0.1, decimalScale: 2 },
    },
  ];

  const nodeField: FieldDef<T> = {
    type: 'select',
    name: 'nodeUuid',
    label: t('common.form.node', {}),
    description:
      nodeUuid && unreachableNodeUuids?.has(nodeUuid)
        ? t('pages.admin.servers.tabs.general.page.form.nodeUnreachableDescription', {})
        : undefined,
    required: true,
    options: (nodes?.items ?? []).map((node) => ({
      label: unreachableNodeUuids?.has(node.uuid)
        ? `${node.name} (${t('pages.admin.servers.tabs.general.page.form.nodeUnreachable', {})})`
        : node.name,
      value: node.uuid,
    })),
    props: {
      searchable: true,
      searchValue: nodes?.search,
      onSearchChange: nodes?.setSearch,
      infiniteScroll: nodes?.infiniteScroll,
      disabled: !canReadNodes,
      loading: nodes?.loading,
    },
  };

  const ownerField: FieldDef<T> = {
    type: 'custom',
    name: '_ownerSelect',
    render: (f) => (
      <FieldActions
        target='admin.servers.owner'
        actions={[ownerCreateAction(t)]}
        search={users.search}
        onSelect={(user) => {
          users.setSearch(user.username);
          f.setFieldValue('ownerUuid', user.uuid as never);
        }}
      >
        <Select
          withAsterisk
          label={t('pages.admin.servers.tabs.general.page.form.owner', {})}
          data={users.items.map((user) => ({ label: `${user.username} (${user.email})`, value: user.uuid }))}
          searchable
          searchValue={users.search}
          onSearchChange={users.setSearch}
          infiniteScroll={users.infiniteScroll}
          loading={users.loading}
          disabled={!canReadUsers}
          key={f.key('ownerUuid')}
          {...f.getInputProps('ownerUuid')}
        />
      </FieldActions>
    ),
  };

  const nestField = buildNestSelectField<T>(t, { form, selectedNestUuid, setSelectedNestUuid, nests, canReadNests });

  const eggField: FieldDef<T> = {
    type: 'custom',
    name: '_eggSelect',
    render: (f) => {
      const eggInputProps = f.getInputProps('eggUuid');

      const select = (
        <Select
          withAsterisk
          label={t('common.form.egg', {})}
          data={
            eggNests
              ? groupEggOptions(eggs.items, eggNests)
              : eggs.items.map((egg) => ({ label: egg.name, value: egg.uuid }))
          }
          searchable
          searchValue={eggs.search}
          onSearchChange={eggs.setSearch}
          infiniteScroll={eggs.infiniteScroll}
          loading={eggs.loading}
          disabled={!canReadEggs || (!eggNests && !selectedNestUuid)}
          key={f.key('eggUuid')}
          {...eggInputProps}
          onChange={(value) => {
            eggInputProps.onChange(value);
            applyEggDefaults(form, eggs, value);
          }}
        />
      );

      if (!eggInstall) return select;

      return (
        <FieldActions
          target='admin.servers.egg'
          actions={[eggInstallAction(t, eggInstall.onClick)]}
          search={eggs.search}
          onSelect={eggInstall.onSelect}
        >
          {select}
        </FieldActions>
      );
    },
  };

  const backupConfigField: FieldDef<T> = {
    type: 'select',
    name: 'backupConfigurationUuid',
    label: t('common.form.backupConfiguration', {}),
    options: backupConfigurations.items.map((bc) => ({ label: bc.name, value: bc.uuid })),
    props: {
      placeholder: t('pages.admin.servers.tabs.general.page.form.backupConfigurationPlaceholder', {}),
      searchable: true,
      searchValue: backupConfigurations.search,
      onSearchChange: backupConfigurations.setSearch,
      infiniteScroll: backupConfigurations.infiniteScroll,
      allowDeselect: true,
      clearable: true,
      disabled: !canReadBackupConfigurations,
      loading: backupConfigurations.loading,
    },
  };

  return mode === 'create'
    ? [
        deploymentModeField,
        ...(deploying ? deploymentFields : [nodeField]),
        ownerField,
        nestField,
        eggField,
        backupConfigField,
      ]
    : [ownerField, backupConfigField, nestField, eggField];
}

function buildServerConfigFields<T extends ServerEggAssignmentFormValues>(
  t: TFunc,
  {
    mode,
    form,
    eggs,
    eggImages,
    nodeTimezone,
  }: {
    mode: ServerFormMode;
    form: UseFormReturnType<T>;
    eggs: EggsResource;
    eggImages: Record<string, string>;
    nodeTimezone: string | null;
  },
): FieldDef<T>[] {
  const timezoneField: FieldDef<T> = {
    type: 'timezone',
    name: 'timezone',
    label: t('common.form.timezone', {}),
    props: {
      placeholder: nodeTimezone ?? t('common.form.timezoneSystem', {}),
      allowDeselect: true,
      clearable: true,
    },
  };

  const createOnlyFields: FieldDef<T>[] =
    mode === 'create'
      ? [
          {
            type: 'switch',
            name: 'startOnCompletion',
            label: t('pages.admin.servers.tabs.general.page.form.startOnCompletion', {}),
            description: t('pages.admin.servers.tabs.general.page.form.startOnCompletionDescription', {}),
          },
          {
            type: 'switch',
            name: 'skipInstaller',
            label: t('pages.admin.servers.tabs.general.page.form.skipInstaller', {}),
            description: t('pages.admin.servers.tabs.general.page.form.skipInstallerDescription', {}),
          },
        ]
      : [];

  return [
    buildPredefinedImageField<T>(t, { form, eggImages }),
    {
      type: 'text',
      name: 'image',
      label: t('common.form.dockerImage', {}),
      required: true,
      props: { placeholder: 'ghcr.io/...' },
    },
    timezoneField,
    buildStartupField<T>(t, { form, eggs }),
    {
      type: 'custom',
      name: 'labels',
      colSpan: 'full',
      advanced: true,
      render: (f) => (
        <MultiKeyValueInput
          label={t('pages.admin.servers.tabs.general.page.form.labels', {})}
          description={t('pages.admin.servers.tabs.general.page.form.labelsDescription', {})}
          options={(f.getValues().labels ?? {}) as Record<string, string>}
          onChange={(labels) => f.setFieldValue('labels', labels as never)}
          placeholderKey='com.example.tier'
          placeholderValue='gold'
        />
      ),
    },
    ...createOnlyFields,
    {
      type: 'switch',
      name: 'hugepagesPassthroughEnabled',
      label: t('pages.admin.servers.tabs.general.page.form.hugepagesPassthroughEnabled', {}),
      description: t('pages.admin.servers.tabs.general.page.form.hugepagesPassthroughEnabledDescription', {}),
      advanced: true,
    },
    {
      type: 'switch',
      name: 'kvmPassthroughEnabled',
      label: t('pages.admin.servers.tabs.general.page.form.kvmPassthroughEnabled', {}),
      description: t('pages.admin.servers.tabs.general.page.form.kvmPassthroughEnabledDescription', {}),
      advanced: true,
    },
  ];
}

export interface ServerFormFieldsOptions<T extends ServerEggAssignmentFormValues> {
  mode: ServerFormMode;
  form: UseFormReturnType<T>;
  nodes?: SearchableResource<z.infer<typeof adminNodeSchema>>;
  users: SearchableResource<z.infer<typeof fullUserSchema>>;
  nests: SearchableResource<z.infer<typeof adminNestSchema>>;
  eggs: EggsResource;
  backupConfigurations: SearchableResource<z.infer<typeof adminBackupConfigurationSchema>>;
  canReadNodes?: boolean;
  canReadUsers: boolean;
  canReadNests: boolean;
  canReadEggs: boolean;
  canReadBackupConfigurations: boolean;
  selectedNestUuid: string | null;
  setSelectedNestUuid: (uuid: string | null) => void;
  eggImages: Record<string, string>;
  nodeUuid: string;
  eggNests?: Map<string, z.infer<typeof adminNestSchema>>;
  eggInstall?: EggInstallOptions;
  locations?: SearchableResource<z.infer<typeof adminLocationSchema>>;
  deploying?: boolean;
}

export function useServerFormFields<T extends ServerEggAssignmentFormValues>(opts: ServerFormFieldsOptions<T>) {
  const { t } = useTranslations();
  const {
    mode,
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
    nodeUuid,
    eggNests,
    eggInstall,
    locations,
    deploying,
  } = opts;

  const { data: bandwidth } = useResource({
    queryKey: queryKeys.admin.nodes.bandwidth(nodeUuid),
    queryFn: () => getNodeBandwidth(nodeUuid),
    enabled: !!nodeUuid,
    silent: true,
  });

  const { data: nodeConfig } = useResource({
    queryKey: queryKeys.admin.nodes.config(nodeUuid),
    queryFn: () => getNodeConfig(nodeUuid),
    enabled: !!nodeUuid,
    silent: true,
  });
  const nodeTimezone = (nodeConfig?.config as { system?: { timezone?: string } } | undefined)?.system?.timezone ?? null;

  const nodeItems = mode === 'create' ? (nodes?.items ?? []) : [];
  const unreachableNodeUuidList = useQueries({
    queries: nodeItems.map((node) => ({
      queryKey: [...queryKeys.admin.nodes.systemDirect(node.uuid), node.publicUrl ?? node.url],
      queryFn: () => getNodeSystemDirect(node),
      enabled: !!canReadNodes,
      retry: false,
    })),
    combine: (results) =>
      results
        .map((result, i) => (result.isError ? nodeItems[i]?.uuid : null))
        .filter(Boolean)
        .join(','),
  });
  const unreachableNodeUuids = useMemo(
    () => new Set(unreachableNodeUuidList ? unreachableNodeUuidList.split(',') : []),
    [unreachableNodeUuidList],
  );

  const basicInfoFields = useMemo(() => buildBasicInfoFields<T>(t), [t]);
  const featureLimitsFields = useMemo(() => buildFeatureLimitsFields<T>(t), [t]);
  const resourceLimitsFields = useMemo(
    () => buildResourceLimitsFields<T>(t, { swapAdvanced: mode === 'create', bandwidth }),
    [t, mode, bandwidth],
  );

  const serverAssignmentFields = useMemo(
    () =>
      buildServerAssignmentFields<T>(t, {
        mode,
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
        eggNests,
        eggInstall,
        unreachableNodeUuids,
        nodeUuid,
        locations,
        deploying,
      }),
    [
      t,
      mode,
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
      eggNests,
      eggInstall,
      unreachableNodeUuids,
      nodeUuid,
      locations,
      deploying,
    ],
  );

  const serverConfigFields = useMemo(
    () => buildServerConfigFields<T>(t, { mode, form, eggs, eggImages, nodeTimezone }),
    [t, mode, form, eggs, eggImages, nodeTimezone],
  );

  return { basicInfoFields, serverAssignmentFields, resourceLimitsFields, serverConfigFields, featureLimitsFields };
}
