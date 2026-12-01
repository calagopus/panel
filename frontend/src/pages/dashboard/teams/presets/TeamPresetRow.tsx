import { faClone, faPencil, faTrash } from '@fortawesome/free-solid-svg-icons';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import duplicateTeamPreset from '@/api/me/teams/presets/duplicateTeamPreset.ts';
import ContextMenuTableRow, { SelectableRowProps } from '@/elements/data-display/ContextMenuTableRow.tsx';
import { TableData } from '@/elements/data-display/Table.tsx';
import ResourceDuplicateModal from '@/elements/modals/ResourceDuplicateModal.tsx';
import Text from '@/elements/typography/Text.tsx';
import { canGrantTeamPreset, canManageTeamPresets } from '@/lib/domain/teams.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userTeamPresetSchema, userTeamPresetUpdateSchema, userTeamSchema } from '@/lib/schemas/user/teams.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import TeamPresetCreateOrUpdateModal from './modals/TeamPresetCreateOrUpdateModal.tsx';
import TeamPresetDeleteModal from './modals/TeamPresetDeleteModal.tsx';

interface TeamPresetRowProps extends SelectableRowProps {
  team: z.infer<typeof userTeamSchema>;
  preset: z.infer<typeof userTeamPresetSchema>;
}

export default function TeamPresetRow({ team, preset, ...rowProps }: TeamPresetRowProps) {
  const { t } = useTranslations();
  const queryClient = useQueryClient();
  const modals = useModalState<'update' | 'duplicate' | 'delete'>();

  const canWrite = canManageTeamPresets(team) && canGrantTeamPreset(team, preset);

  return (
    <>
      <TeamPresetCreateOrUpdateModal team={team} contextPreset={preset} {...modals.bind('update')} />
      <ResourceDuplicateModal
        {...modals.bind('duplicate')}
        resourceName={t('pages.account.teams.tabs.presets.resourceName', {})}
        sourceName={preset.name}
        maxLength={userTeamPresetUpdateSchema.shape.name.maxLength ?? undefined}
        duplicate={(name) => duplicateTeamPreset(team.uuid, preset.uuid, name)}
        onDuplicated={() => queryClient.invalidateQueries({ queryKey: queryKeys.user.teams.presets(team.uuid) })}
      />
      <TeamPresetDeleteModal team={team} preset={preset} {...modals.bind('delete')} />

      <ContextMenuTableRow
        {...rowProps}
        selectionId={preset.uuid}
        items={[
          {
            type: 'action',
            icon: faPencil,
            label: t('common.button.edit', {}),
            onClick: () => modals.open('update'),
            color: 'gray',
            canAccess: canWrite,
          },
          {
            type: 'action',
            icon: faClone,
            label: t('common.button.duplicate', {}),
            onClick: () => modals.open('duplicate'),
            color: 'gray',
            canAccess: canWrite,
          },
          {
            type: 'action',
            icon: faTrash,
            label: t('common.button.delete', {}),
            onClick: () => modals.open('delete'),
            color: 'red',
            canAccess: canWrite,
          },
        ]}
        registry={window.extensionContext.extensionRegistry.pages.dashboard.teams.view.presets.contextMenu}
        registryProps={{ team, preset }}
      >
        <TableData>
          {preset.name}
          {preset.description && (
            <Text size='xs' c='dimmed'>
              {preset.description}
            </Text>
          )}
        </TableData>

        <TableData>{preset.weight}</TableData>

        <TableData>{preset.permissions.length}</TableData>

        <TableData>{preset.ignoredFiles.length}</TableData>
      </ContextMenuTableRow>
    </>
  );
}
