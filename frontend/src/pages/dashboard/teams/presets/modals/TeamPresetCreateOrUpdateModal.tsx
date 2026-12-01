import { ModalProps } from '@mantine/core';
import { z } from 'zod';
import createTeamPreset from '@/api/me/teams/presets/createTeamPreset.ts';
import updateTeamPreset from '@/api/me/teams/presets/updateTeamPreset.ts';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { appendInheritedIgnoredFiles, stripInheritedIgnoredFiles } from '@/lib/domain/subusers.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userTeamPresetSchema, userTeamPresetUpdateSchema, userTeamSchema } from '@/lib/schemas/user/teams.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import TeamPresetFields from '../TeamPresetFields.tsx';

type TeamPresetFormValues = z.infer<typeof userTeamPresetUpdateSchema>;

const emptyFormValues: TeamPresetFormValues = {
  name: '',
  description: '',
  weight: 0,
  permissions: [],
  ignoredFiles: [],
};

type Props = ModalProps & {
  team: z.infer<typeof userTeamSchema>;
  contextPreset?: z.infer<typeof userTeamPresetSchema>;
};

export default function TeamPresetCreateOrUpdateModal({ team, contextPreset, ...props }: Props) {
  const { t } = useTranslations();
  const toastAction = useToastAction();

  const inheritedIgnoredFiles = team.membership?.preset.ignoredFiles ?? [];

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<TeamPresetFormValues>({
    initialValues: emptyFormValues,
    schema: userTeamPresetUpdateSchema,
    opened: props.opened,
    hydrate: () =>
      contextPreset
        ? {
            name: contextPreset.name,
            description: contextPreset.description ?? '',
            weight: contextPreset.weight,
            permissions: contextPreset.permissions,
            ignoredFiles: stripInheritedIgnoredFiles(contextPreset.ignoredFiles, inheritedIgnoredFiles),
          }
        : undefined,
    onClose: props.onClose,
    onSubmit: async (values) => {
      const data = {
        ...values,
        permissions: Array.from(values.permissions),
        ignoredFiles: appendInheritedIgnoredFiles(values.ignoredFiles, inheritedIgnoredFiles),
      };

      if (contextPreset) {
        await toastAction(updateTeamPreset(team.uuid, contextPreset.uuid, data), {
          success: t('pages.account.teams.tabs.presets.modal.updatePreset.toast.updated', {}),
          invalidate: [queryKeys.user.teams.all()],
        });
      } else {
        await toastAction(createTeamPreset(team.uuid, data), {
          success: t('pages.account.teams.tabs.presets.modal.createPreset.toast.created', {}),
          invalidate: [queryKeys.user.teams.presets(team.uuid)],
        });
      }
    },
  });

  return (
    <FormModal
      title={
        contextPreset
          ? t('pages.account.teams.tabs.presets.modal.updatePreset.title', {})
          : t('pages.account.teams.tabs.presets.modal.createPreset.title', {})
      }
      isDirty={isDirty}
      loading={loading}
      size='95%'
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack>
        <TeamPresetFields team={team} form={form} />

        <FormModalFooter
          submitLabel={contextPreset ? t('common.button.update', {}) : t('common.button.create', {})}
          loading={loading}
          disabled={!form.isValid()}
          onClose={handleClose}
        />
      </Stack>
    </FormModal>
  );
}
