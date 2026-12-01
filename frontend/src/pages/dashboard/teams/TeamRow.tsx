import { faArrowRightFromBracket, faTrash } from '@fortawesome/free-solid-svg-icons';
import { useState } from 'react';
import { z } from 'zod';
import acceptTeamInvite from '@/api/me/teams/acceptTeamInvite.ts';
import getTeamCounts from '@/api/me/teams/getTeamCounts.ts';
import leaveTeam from '@/api/me/teams/leaveTeam.ts';
import Button from '@/elements/buttons/Button.tsx';
import Badge from '@/elements/data-display/Badge.tsx';
import ContextMenuTableRow from '@/elements/data-display/ContextMenuTableRow.tsx';
import CountCell from '@/elements/data-display/CountCell.tsx';
import { TableData } from '@/elements/data-display/Table.tsx';
import TableLink from '@/elements/data-display/TableLink.tsx';
import Group from '@/elements/layout/Group.tsx';
import FormattedTimestamp from '@/elements/time/FormattedTimestamp.tsx';
import { isTeamInvitePending, isTeamMember, isTeamOwner, teamQueryKeys } from '@/lib/domain/teams.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userTeamSchema } from '@/lib/schemas/user/teams.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import TeamDeleteModal from './modals/TeamDeleteModal.tsx';
import TeamLeaveModal from './modals/TeamLeaveModal.tsx';

export default function TeamRow({ team }: { team: z.infer<typeof userTeamSchema> }) {
  const { t } = useTranslations();
  const toastAction = useToastAction();
  const modals = useModalState<'leave' | 'delete'>();
  const [answering, setAnswering] = useState<'accept' | 'decline' | null>(null);

  const { data: counts, loading: countsLoading } = useResource({
    queryKey: queryKeys.user.teams.counts(),
    queryFn: getTeamCounts,
    silent: true,
  });

  const pending = isTeamInvitePending(team);

  const doAnswer = async (answer: 'accept' | 'decline') => {
    setAnswering(answer);
    await toastAction.safe(answer === 'accept' ? acceptTeamInvite(team.uuid) : leaveTeam(team.uuid), {
      success:
        answer === 'accept'
          ? t('pages.account.teams.toast.inviteAccepted', {})
          : t('pages.account.teams.toast.inviteDeclined', {}),
      invalidate: teamQueryKeys(),
    });
    setAnswering(null);
  };

  return (
    <>
      <TeamDeleteModal team={team} {...modals.bind('delete')} />
      <TeamLeaveModal team={team} {...modals.bind('leave')} />

      <ContextMenuTableRow
        items={[
          {
            type: 'action',
            icon: faArrowRightFromBracket,
            label: t('pages.account.teams.button.leave', {}),
            hidden: isTeamOwner(team) || pending,
            onClick: () => modals.open('leave'),
            color: 'red',
          },
          {
            type: 'action',
            icon: faTrash,
            label: t('common.button.delete', {}),
            hidden: !isTeamOwner(team),
            onClick: () => modals.open('delete'),
            color: 'red',
          },
        ]}
        registry={window.extensionContext.extensionRegistry.pages.dashboard.teams.teamContextMenu}
        registryProps={{ team }}
      >
        <TableData>
          {pending ? team.name : <TableLink to={`/account/teams/${team.uuid}`}>{team.name}</TableLink>}
        </TableData>

        <TableData>{team.owner.username}</TableData>

        <TableData>
          {!isTeamMember(team) ? (
            <Badge color='blue'>{t('pages.account.teams.badge.owner', {})}</Badge>
          ) : pending ? (
            <Badge color='yellow'>{t('pages.account.teams.badge.invited', {})}</Badge>
          ) : (
            team.membership.preset.name
          )}
        </TableData>

        <CountCell loaded={!!counts} loading={countsLoading} value={counts?.[team.uuid]?.teamServers} />
        <CountCell loaded={!!counts} loading={countsLoading} value={counts?.[team.uuid]?.teamMembers} />

        <TableData>
          <FormattedTimestamp timestamp={team.created} />
        </TableData>

        <TableData>
          {pending && (
            <Group gap='xs' justify='flex-end' wrap='nowrap'>
              <Button
                size='compact-sm'
                color='green'
                loading={answering === 'accept'}
                disabled={answering !== null}
                onClick={() => doAnswer('accept')}
              >
                {t('pages.account.teams.button.accept', {})}
              </Button>
              <Button
                size='compact-sm'
                variant='default'
                loading={answering === 'decline'}
                disabled={answering !== null}
                onClick={() => doAnswer('decline')}
              >
                {t('pages.account.teams.button.decline', {})}
              </Button>
            </Group>
          )}
        </TableData>
      </ContextMenuTableRow>
    </>
  );
}
