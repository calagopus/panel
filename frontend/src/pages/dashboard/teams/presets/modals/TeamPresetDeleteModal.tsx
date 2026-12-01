import { ModalProps } from '@mantine/core';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import deleteTeamPreset from '@/api/me/teams/presets/deleteTeamPreset.ts';
import TeamPresetSelect from '@/elements/input/TeamPresetSelect.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userTeamPresetSchema, userTeamSchema } from '@/lib/schemas/user/teams.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type Props = ModalProps & {
  team: z.infer<typeof userTeamSchema>;
  preset: z.infer<typeof userTeamPresetSchema>;
};

export default function TeamPresetDeleteModal({ team, preset, ...props }: Props) {
  const { t } = useTranslations();
  const toastAction = useToastAction();

  const [replacementPresetUuid, setReplacementPresetUuid] = useState<string | null>(null);

  useEffect(() => {
    if (props.opened) {
      setReplacementPresetUuid(null);
    }
  }, [props.opened]);

  return (
    <ConfirmationModal
      {...props}
      title={t('pages.account.teams.tabs.presets.modal.deletePreset.title', {})}
      confirm={t('common.button.delete', {})}
      onConfirmed={() =>
        toastAction(deleteTeamPreset(team.uuid, preset.uuid, replacementPresetUuid), {
          success: t('pages.account.teams.tabs.presets.modal.deletePreset.toast.deleted', {}),
          invalidate: [queryKeys.user.teams.all()],
        }).then(props.onClose)
      }
    >
      <Stack>
        {t('common.modal.delete.content', { name: preset.name }).md()}

        <TeamPresetSelect
          clearable
          label={t('pages.account.teams.tabs.presets.modal.deletePreset.form.replacement', {})}
          description={t('pages.account.teams.tabs.presets.modal.deletePreset.form.replacementDescription', {})}
          team={team}
          exclude={[preset.uuid]}
          value={replacementPresetUuid}
          onChange={setReplacementPresetUuid}
        />
      </Stack>
    </ConfirmationModal>
  );
}
