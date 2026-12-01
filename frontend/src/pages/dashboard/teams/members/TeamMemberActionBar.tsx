import { faTrash, faTriangleExclamation, faUser } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import deleteTeamMember from '@/api/me/teams/members/deleteTeamMember.ts';
import BulkActionButton from '@/elements/BulkActionButton.tsx';
import { ItemPreviewRow } from '@/elements/data-display/ItemPreviewList.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import SelectionActionBar from '@/elements/SelectionActionBar.tsx';
import { canRemoveTeamMember } from '@/lib/domain/teams.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userTeamMemberSchema, userTeamSchema } from '@/lib/schemas/user/teams.ts';
import { TableSelection } from '@/plugins/selection/useTableSelection.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function TeamMemberActionBar({
  team,
  selection,
  onFinished,
}: {
  team: z.infer<typeof userTeamSchema>;
  selection: TableSelection<z.infer<typeof userTeamMemberSchema>, 'uuid'>;
  onFinished: () => void;
}) {
  const { t, tItem } = useTranslations();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const removable = selection.selected.values().filter((member) => canRemoveTeamMember(team, member, user?.uuid));
  const skipped = selection.selected.size - removable.length;

  return (
    <SelectionActionBar
      opened={selection.selected.size > 0}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.teams.view.members.actionBar}
      slotName='teamMembers-actionBar'
    >
      <BulkActionButton
        action='remove'
        label={t('common.button.remove', {})}
        icon={faTrash}
        color='red'
        items={removable}
        skipped={skipped}
        itemKey='teamMember'
        verb={t('common.bulkActions.verb.removed', {})}
        request={(member) => deleteTeamMember(team.uuid, member.user.uuid)}
        onFinished={() => {
          selection.clear();
          onFinished();
        }}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: queryKeys.user.teams.all() })}
        confirm={{
          title: t('pages.account.teams.tabs.members.modal.removeMembers.title', {}),
          content: t('pages.account.teams.tabs.members.modal.removeMembers.content', {
            members: tItem('teamMember', removable.length),
          }).md(),
          preview: {
            getKey: (member) => member.user.uuid,
            render: (member) => (
              <ItemPreviewRow
                icon={<FontAwesomeIcon icon={faUser} />}
                name={member.user.username}
                description={member.preset.name}
              />
            ),
          },
          alerts: skipped > 0 && (
            <Alert color='yellow' icon={faTriangleExclamation}>
              {t('pages.account.teams.tabs.members.modal.removeMembers.alert.skipped', {
                members: tItem('teamMember', skipped),
              })}
            </Alert>
          ),
        }}
      />
    </SelectionActionBar>
  );
}
