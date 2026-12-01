import { faPeopleGroup, faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import getTeams from '@/api/me/teams/getTeams.ts';
import Button from '@/elements/buttons/Button.tsx';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import Table from '@/elements/data-display/Table.tsx';
import EmptyState from '@/elements/feedback/EmptyState.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { dashboardTeamTableColumns } from '@/lib/tableColumns.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import TeamCreateModal from './modals/TeamCreateModal.tsx';
import TeamRow from './TeamRow.tsx';

export default function DashboardTeams() {
  const { t } = useTranslations();
  const allowCreatingTeams = useGlobalStore((state) => state.settings.user.allowCreatingTeams);
  const modals = useModalState<'create'>();

  const {
    data: teams,
    tableProps,
    searchProps,
    debouncedSearch,
    isEmptyUnfiltered,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.user.teams.all(),
    fetcher: getTeams,
  });

  const createButton = (label: string) => (
    <Button
      onClick={() => modals.open('create')}
      color='blue'
      leftSection={<FontAwesomeIcon icon={faPlus} />}
      disabled={!teams}
    >
      {label}
    </Button>
  );

  return (
    <AccountContentContainer
      title={t('pages.account.teams.title', {})}
      subtitle={t('pages.account.teams.subtitle', {})}
      search={searchProps.search}
      setSearch={isEmptyUnfiltered ? undefined : searchProps.setSearch}
      contentRight={isEmptyUnfiltered || !allowCreatingTeams ? undefined : createButton(t('common.button.create', {}))}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.teams.container}
    >
      <TeamCreateModal {...modals.bind('create')} />

      <Table
        columns={dashboardTeamTableColumns()}
        {...tableProps}
        empty={
          debouncedSearch ? undefined : (
            <EmptyState
              flush
              icon={faPeopleGroup}
              title={t('pages.account.teams.empty.title', {})}
              description={
                allowCreatingTeams
                  ? t('pages.account.teams.empty.description', {})
                  : t('pages.account.teams.empty.descriptionReadOnly', {})
              }
            >
              {allowCreatingTeams && createButton(t('pages.account.teams.button.createFirstTeam', {}))}
            </EmptyState>
          )
        }
      >
        {teams?.data.map((team) => (
          <TeamRow key={team.uuid} team={team} />
        ))}
      </Table>
    </AccountContentContainer>
  );
}
