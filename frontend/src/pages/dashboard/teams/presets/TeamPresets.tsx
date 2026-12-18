import { faIdBadge } from '@fortawesome/free-solid-svg-icons';
import { z } from 'zod';
import getTeamPresets from '@/api/me/teams/presets/getTeamPresets.ts';
import LimitButton from '@/elements/buttons/LimitButton.tsx';
import AccountSubContentContainer from '@/elements/containers/AccountSubContentContainer.tsx';
import SelectableTable from '@/elements/data-display/SelectableTable.tsx';
import EmptyState from '@/elements/feedback/EmptyState.tsx';
import { canManageTeamPresets } from '@/lib/domain/teams.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userTeamSchema } from '@/lib/schemas/user/teams.ts';
import { dashboardTeamPresetTableColumns } from '@/lib/tableColumns.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useUnfilteredTotal } from '@/plugins/resource/useUnfilteredTotal.ts';
import { useTableSelection } from '@/plugins/selection/useTableSelection.ts';
import { useAccountLimit } from '@/plugins/useAccountLimit.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import TeamPresetCreateOrUpdateModal from './modals/TeamPresetCreateOrUpdateModal.tsx';
import TeamPresetActionBar from './TeamPresetActionBar.tsx';
import TeamPresetRow from './TeamPresetRow.tsx';

export default function TeamPresets({ team }: { team: z.infer<typeof userTeamSchema> }) {
  const { t } = useTranslations();
  const modals = useModalState<'create'>();
  const canManage = canManageTeamPresets(team);

  const {
    data: presets,
    tableProps,
    searchProps,
    debouncedSearch,
    isEmptyUnfiltered,
    refetch,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.user.teams.presets(team.uuid),
    fetcher: (page, search, perPage) => getTeamPresets(team.uuid, page, search, perPage),
  });

  const selection = useTableSelection({ items: presets?.data, shortcuts: canManage });
  const total =
    useUnfilteredTotal(queryKeys.user.teams.presets(team.uuid), (page, search, perPage) =>
      getTeamPresets(team.uuid, page, search, perPage),
    ) ?? presets?.total;
  const limit = useAccountLimit({
    setting: 'maxTeamPresetCount',
    total,
    itemKey: 'teamPreset',
    scope: 'team',
  });

  const createButton = (label: string) => (
    <LimitButton limit={limit} disabled={!presets} onClick={() => modals.open('create')}>
      {label}
    </LimitButton>
  );

  return (
    <AccountSubContentContainer
      title={t('pages.account.teams.tabs.presets.title', {})}
      subtitle={t('pages.account.teams.tabs.presets.subtitle', {})}
      titleOrder={2}
      search={searchProps.search}
      setSearch={isEmptyUnfiltered ? undefined : searchProps.setSearch}
      contentRight={isEmptyUnfiltered || !canManage ? undefined : createButton(t('common.button.create', {}))}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.teams.view.presets.subContainer}
      registryProps={{ team }}
    >
      <TeamPresetCreateOrUpdateModal team={team} {...modals.bind('create')} />

      <TeamPresetActionBar team={team} selection={selection} onFinished={refetch} />

      <SelectableTable
        selection={selection}
        selectable={canManage}
        columns={dashboardTeamPresetTableColumns()}
        items={presets?.data}
        getKey={(preset) => preset.uuid}
        renderRow={(preset, rowProps) => <TeamPresetRow team={team} preset={preset} {...rowProps} />}
        {...tableProps}
        empty={
          debouncedSearch ? undefined : (
            <EmptyState
              flush
              icon={faIdBadge}
              title={t('pages.account.teams.tabs.presets.empty.title', {})}
              description={
                canManage
                  ? t('pages.account.teams.tabs.presets.empty.description', {})
                  : t('pages.account.teams.tabs.presets.empty.descriptionReadOnly', {})
              }
            >
              {canManage && createButton(t('pages.account.teams.tabs.presets.button.createFirstPreset', {}))}
            </EmptyState>
          )
        }
      />
    </AccountSubContentContainer>
  );
}
