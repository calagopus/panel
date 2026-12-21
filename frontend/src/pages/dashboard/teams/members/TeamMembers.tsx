import { faUsers } from '@fortawesome/free-solid-svg-icons';
import { z } from 'zod';
import getTeamMembers from '@/api/me/teams/members/getTeamMembers.ts';
import LimitButton from '@/elements/buttons/LimitButton.tsx';
import AccountSubContentContainer from '@/elements/containers/AccountSubContentContainer.tsx';
import SelectableTable from '@/elements/data-display/SelectableTable.tsx';
import EmptyState from '@/elements/feedback/EmptyState.tsx';
import { canManageTeamMembers } from '@/lib/domain/teams.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userTeamSchema } from '@/lib/schemas/user/teams.ts';
import { dashboardTeamMemberTableColumns } from '@/lib/tableColumns.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useUnfilteredTotal } from '@/plugins/resource/useUnfilteredTotal.ts';
import { useTableSelection } from '@/plugins/selection/useTableSelection.ts';
import { useAccountLimit } from '@/plugins/useAccountLimit.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import TeamMemberCreateModal from './modals/TeamMemberCreateModal.tsx';
import TeamMemberActionBar from './TeamMemberActionBar.tsx';
import TeamMemberRow from './TeamMemberRow.tsx';

export default function TeamMembers({ team }: { team: z.infer<typeof userTeamSchema> }) {
  const { t } = useTranslations();
  const modals = useModalState<'create'>();
  const canManage = canManageTeamMembers(team);

  const {
    data: members,
    tableProps,
    searchProps,
    debouncedSearch,
    isEmptyUnfiltered,
    refetch,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.user.teams.members(team.uuid),
    fetcher: (page, search, perPage) => getTeamMembers(team.uuid, page, search, perPage),
  });

  const selection = useTableSelection({
    items: members?.data,
    identify: (member) => member.user.uuid,
    shortcuts: canManage,
  });

  const total =
    useUnfilteredTotal(queryKeys.user.teams.members(team.uuid), (page, search, perPage) =>
      getTeamMembers(team.uuid, page, search, perPage),
    ) ?? members?.total;
  const limit = useAccountLimit({
    setting: 'maxTeamMemberCount',
    total,
    itemKey: 'teamMember',
    scope: 'team',
    usage: 'invited',
  });

  const inviteButton = (
    <LimitButton limit={limit} disabled={!members} onClick={() => modals.open('create')}>
      {t('pages.account.teams.tabs.members.button.invite', {})}
    </LimitButton>
  );

  return (
    <AccountSubContentContainer
      title={t('pages.account.teams.tabs.members.title', {})}
      subtitle={limit.subtitle}
      titleOrder={2}
      search={searchProps.search}
      setSearch={isEmptyUnfiltered ? undefined : searchProps.setSearch}
      contentRight={isEmptyUnfiltered ? undefined : inviteButton}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.teams.view.members.subContainer}
      registryProps={{ team }}
    >
      <TeamMemberCreateModal team={team} {...modals.bind('create')} />

      <TeamMemberActionBar team={team} selection={selection} onFinished={refetch} />

      <SelectableTable
        selection={selection}
        selectable={canManage}
        columns={dashboardTeamMemberTableColumns()}
        items={members?.data}
        getKey={(member) => member.user.uuid}
        renderRow={(member, rowProps) => <TeamMemberRow team={team} member={member} {...rowProps} />}
        {...tableProps}
        empty={
          debouncedSearch ? undefined : (
            <EmptyState
              flush
              icon={faUsers}
              title={t('pages.account.teams.tabs.members.empty.title', {})}
              description={t('pages.account.teams.tabs.members.empty.description', {})}
            >
              {inviteButton}
            </EmptyState>
          )
        }
      />
    </AccountSubContentContainer>
  );
}
