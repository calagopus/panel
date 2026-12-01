import { faIdBadge, faTrash, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import deleteTeamPreset from '@/api/me/teams/presets/deleteTeamPreset.ts';
import BulkActionButton from '@/elements/BulkActionButton.tsx';
import { ItemPreviewRow } from '@/elements/data-display/ItemPreviewList.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import SelectionActionBar from '@/elements/SelectionActionBar.tsx';
import { canGrantTeamPreset } from '@/lib/domain/teams.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userTeamPresetSchema, userTeamSchema } from '@/lib/schemas/user/teams.ts';
import { TableSelection } from '@/plugins/selection/useTableSelection.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function TeamPresetActionBar({
  team,
  selection,
  onFinished,
}: {
  team: z.infer<typeof userTeamSchema>;
  selection: TableSelection<z.infer<typeof userTeamPresetSchema>, 'uuid'>;
  onFinished: () => void;
}) {
  const { t, tItem } = useTranslations();
  const queryClient = useQueryClient();

  const deletable = selection.selected.values().filter((preset) => canGrantTeamPreset(team, preset));
  const skipped = selection.selected.size - deletable.length;

  return (
    <SelectionActionBar
      opened={selection.selected.size > 0}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.teams.view.presets.actionBar}
      slotName='teamPresets-actionBar'
    >
      <BulkActionButton
        action='delete'
        label={t('common.button.delete', {})}
        icon={faTrash}
        color='red'
        items={deletable}
        skipped={skipped}
        itemKey='teamPreset'
        verb={t('common.bulkActions.verb.deleted', {})}
        request={(preset) => deleteTeamPreset(team.uuid, preset.uuid, null)}
        onFinished={() => {
          selection.clear();
          onFinished();
        }}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: queryKeys.user.teams.all() })}
        confirm={{
          title: t('pages.account.teams.tabs.presets.modal.deletePresets.title', {}),
          content: t('pages.account.teams.tabs.presets.modal.deletePresets.content', {
            presets: tItem('teamPreset', deletable.length),
          }).md(),
          preview: {
            getKey: (preset) => preset.uuid,
            render: (preset) => (
              <ItemPreviewRow
                icon={<FontAwesomeIcon icon={faIdBadge} />}
                name={preset.name}
                description={preset.description}
              />
            ),
          },
          alerts: skipped > 0 && (
            <Alert color='yellow' icon={faTriangleExclamation}>
              {t('pages.account.teams.tabs.presets.modal.deletePresets.alert.skipped', {
                presets: tItem('teamPreset', skipped),
              })}
            </Alert>
          ),
        }}
      />
    </SelectionActionBar>
  );
}
