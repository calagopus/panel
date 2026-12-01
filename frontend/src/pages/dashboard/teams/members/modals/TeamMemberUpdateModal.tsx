import { ModalProps } from '@mantine/core';
import { z } from 'zod';
import updateTeamMember from '@/api/me/teams/members/updateTeamMember.ts';
import MultiSelect from '@/elements/input/MultiSelect.tsx';
import TeamPresetSelect from '@/elements/input/TeamPresetSelect.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { grantableTeamManagement } from '@/lib/domain/teams.ts';
import { teamMemberManagementLabelMapping } from '@/lib/enums.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import {
  userTeamMemberManagement,
  userTeamMemberSchema,
  userTeamMemberUpdateSchema,
  userTeamSchema,
} from '@/lib/schemas/user/teams.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type Props = ModalProps & {
  team: z.infer<typeof userTeamSchema>;
  member: z.infer<typeof userTeamMemberSchema>;
};

export default function TeamMemberUpdateModal({ team, member, ...props }: Props) {
  const { t } = useTranslations();
  const toastAction = useToastAction();

  const memberValues = () => ({ presetUuid: member.preset.uuid, management: member.management });

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<
    z.infer<typeof userTeamMemberUpdateSchema>
  >({
    initialValues: memberValues(),
    schema: userTeamMemberUpdateSchema,
    opened: props.opened,
    hydrate: memberValues,
    onClose: props.onClose,
    onSubmit: async (values) => {
      await toastAction(updateTeamMember(team.uuid, member.user.uuid, values), {
        success: t('pages.account.teams.tabs.members.modal.updateMember.toast.updated', {}),
        invalidate: [queryKeys.user.teams.all()],
      });
    },
  });

  // what the member already holds stays listed even when the caller could not hand it out
  const managementOptions = userTeamMemberManagement.options.filter(
    (management) => grantableTeamManagement(team).includes(management) || member.management.includes(management),
  );

  return (
    <FormModal
      title={t('pages.account.teams.tabs.members.modal.updateMember.title', { username: member.user.username })}
      isDirty={isDirty}
      loading={loading}
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack>
        <TeamPresetSelect
          withAsterisk
          allowDeselect={false}
          label={t('pages.account.teams.tabs.members.form.preset', {})}
          description={t('pages.account.teams.tabs.members.form.presetDescription', {})}
          team={team}
          includeItems={[member.preset]}
          value={form.values.presetUuid || null}
          onChange={(uuid) => form.setFieldValue('presetUuid', uuid ?? '')}
          error={form.errors.presetUuid}
        />

        <MultiSelect
          label={t('pages.account.teams.tabs.members.form.management', {})}
          description={t('pages.account.teams.tabs.members.form.managementDescription', {})}
          data={managementOptions.map((management) => ({
            value: management,
            label: teamMemberManagementLabelMapping[management](),
          }))}
          {...form.getInputProps('management')}
        />

        <FormModalFooter
          submitLabel={t('common.button.update', {})}
          loading={loading}
          disabled={!form.isValid()}
          onClose={handleClose}
        />
      </Stack>
    </FormModal>
  );
}
