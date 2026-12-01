import { faLock, faLockOpen, faPencil, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { z } from 'zod';
import deleteTeamMember from '@/api/me/teams/members/deleteTeamMember.ts';
import Avatar from '@/elements/data-display/Avatar.tsx';
import Badge from '@/elements/data-display/Badge.tsx';
import ContextMenuTableRow, { SelectableRowProps } from '@/elements/data-display/ContextMenuTableRow.tsx';
import { TableData } from '@/elements/data-display/Table.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import FormattedTimestamp from '@/elements/time/FormattedTimestamp.tsx';
import { canRemoveTeamMember, outranksTeamPreset, teamManagementLabel } from '@/lib/domain/teams.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userTeamMemberSchema, userTeamSchema } from '@/lib/schemas/user/teams.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import TeamMemberUpdateModal from './modals/TeamMemberUpdateModal.tsx';

interface TeamMemberRowProps extends SelectableRowProps {
  team: z.infer<typeof userTeamSchema>;
  member: z.infer<typeof userTeamMemberSchema>;
}

export default function TeamMemberRow({ team, member, ...rowProps }: TeamMemberRowProps) {
  const { t } = useTranslations();
  const { user } = useAuth();
  const toastAction = useToastAction();
  const modals = useModalState<'update' | 'remove'>();

  const isSelf = member.user.uuid === user?.uuid;
  const outranks = !isSelf && outranksTeamPreset(team, member.preset);
  const canRemove = canRemoveTeamMember(team, member, user?.uuid);

  return (
    <>
      <TeamMemberUpdateModal team={team} member={member} {...modals.bind('update')} />

      <ConfirmationModal
        {...modals.bind('remove')}
        title={t('pages.account.teams.tabs.members.modal.removeMember.title', {})}
        confirm={t('common.button.remove', {})}
        onConfirmed={() =>
          toastAction(deleteTeamMember(team.uuid, member.user.uuid), {
            success: t('pages.account.teams.tabs.members.modal.removeMember.toast.removed', {}),
            invalidate: [queryKeys.user.teams.all()],
          }).then(modals.close)
        }
      >
        {t('pages.account.teams.tabs.members.modal.removeMember.content', { username: member.user.username }).md()}
      </ConfirmationModal>

      <ContextMenuTableRow
        {...rowProps}
        selectionId={member.user.uuid}
        items={[
          {
            type: 'action',
            icon: faPencil,
            label: t('common.button.edit', {}),
            onClick: () => modals.open('update'),
            color: 'gray',
            canAccess: outranks,
          },
          {
            type: 'action',
            icon: faTrash,
            label: t('common.button.remove', {}),
            onClick: () => modals.open('remove'),
            color: 'red',
            canAccess: canRemove,
          },
        ]}
        registry={window.extensionContext.extensionRegistry.pages.dashboard.teams.view.members.contextMenu}
        registryProps={{ team, member }}
      >
        <TableData>
          <div className='size-5 aspect-square relative'>
            <Avatar size={20} className='select-none' src={member.user.avatar} name={member.user.username} />
          </div>
        </TableData>

        <TableData>{member.user.username}</TableData>

        <TableData>{member.preset.name}</TableData>

        <TableData>{teamManagementLabel(member.management)}</TableData>

        <TableData>
          {member.user.totpEnabled ? (
            <FontAwesomeIcon className='text-(--mantine-color-green-text)' icon={faLock} />
          ) : (
            <FontAwesomeIcon className='text-(--mantine-color-red-text)' icon={faLockOpen} />
          )}
        </TableData>

        <TableData>
          {member.accepted ? (
            <FormattedTimestamp timestamp={member.accepted} />
          ) : (
            <Badge color='yellow'>{t('pages.account.teams.badge.invited', {})}</Badge>
          )}
        </TableData>
      </ContextMenuTableRow>
    </>
  );
}
