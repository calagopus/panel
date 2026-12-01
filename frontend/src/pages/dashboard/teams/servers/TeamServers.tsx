import { faPlus, faServer } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { z } from 'zod';
import getTeamServers from '@/api/me/teams/servers/getTeamServers.ts';
import Button from '@/elements/buttons/Button.tsx';
import AccountSubContentContainer from '@/elements/containers/AccountSubContentContainer.tsx';
import SelectableTable from '@/elements/data-display/SelectableTable.tsx';
import EmptyState from '@/elements/feedback/EmptyState.tsx';
import { isTeamOwner } from '@/lib/domain/teams.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userTeamSchema } from '@/lib/schemas/user/teams.ts';
import { dashboardTeamServerTableColumns } from '@/lib/tableColumns.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useTableSelection } from '@/plugins/selection/useTableSelection.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import TeamServerAttachModal from './modals/TeamServerAttachModal.tsx';
import TeamServerActionBar from './TeamServerActionBar.tsx';
import TeamServerRow from './TeamServerRow.tsx';

export default function TeamServers({ team }: { team: z.infer<typeof userTeamSchema> }) {
  const { t } = useTranslations();
  const modals = useModalState<'attach'>();
  const isOwner = isTeamOwner(team);

  const {
    data: servers,
    tableProps,
    searchProps,
    debouncedSearch,
    isEmptyUnfiltered,
    refetch,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.user.teams.servers(team.uuid),
    fetcher: (page, search, perPage) => getTeamServers(team.uuid, page, search, perPage),
  });

  const selection = useTableSelection({ items: servers?.data, shortcuts: isOwner });

  const attachButton = (
    <Button onClick={() => modals.open('attach')} color='blue' leftSection={<FontAwesomeIcon icon={faPlus} />}>
      {t('pages.account.teams.tabs.servers.button.attach', {})}
    </Button>
  );

  return (
    <AccountSubContentContainer
      title={t('pages.account.teams.tabs.servers.title', {})}
      titleOrder={2}
      search={searchProps.search}
      setSearch={isEmptyUnfiltered ? undefined : searchProps.setSearch}
      contentRight={isEmptyUnfiltered || !isOwner ? undefined : attachButton}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.teams.view.servers.subContainer}
      registryProps={{ team }}
    >
      <TeamServerAttachModal team={team} {...modals.bind('attach')} />

      <TeamServerActionBar team={team} selection={selection} onFinished={refetch} />

      <SelectableTable
        selection={selection}
        selectable={isOwner}
        columns={dashboardTeamServerTableColumns()}
        items={servers?.data}
        getKey={(server) => server.uuid}
        renderRow={(server, rowProps) => <TeamServerRow team={team} server={server} {...rowProps} />}
        {...tableProps}
        empty={
          debouncedSearch ? undefined : (
            <EmptyState
              flush
              icon={faServer}
              title={t('pages.account.teams.tabs.servers.empty.title', {})}
              description={
                isOwner
                  ? t('pages.account.teams.tabs.servers.empty.description', {})
                  : t('pages.account.teams.tabs.servers.empty.descriptionReadOnly', {})
              }
            >
              {isOwner && attachButton}
            </EmptyState>
          )
        }
      />
    </AccountSubContentContainer>
  );
}
