import { faCircleInfo } from '@fortawesome/free-solid-svg-icons';
import { ModalProps } from '@mantine/core';
import { isAxiosError } from 'axios';
import { z } from 'zod';
import { httpErrorToHuman } from '@/api/axios.ts';
import createTeamMember from '@/api/me/teams/members/createTeamMember.ts';
import Captcha, { useCaptcha } from '@/elements/captcha/Captcha.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import MultiSelect from '@/elements/input/MultiSelect.tsx';
import TeamPresetSelect from '@/elements/input/TeamPresetSelect.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { grantableTeamManagement } from '@/lib/domain/teams.ts';
import { teamMemberManagementLabelMapping } from '@/lib/enums.ts';
import { ignorePasswordManagerProps } from '@/lib/passwordManager.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userTeamMemberCreateSchema, userTeamSchema } from '@/lib/schemas/user/teams.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';

type Props = ModalProps & {
  team: z.infer<typeof userTeamSchema>;
};

export default function TeamMemberCreateModal({ team, ...props }: Props) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const passwordLoginEnabled = useGlobalStore((state) => state.settings.app.passwordLoginEnabled);
  const toastAction = useToastAction();

  const captcha = useCaptcha();

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<
    z.infer<typeof userTeamMemberCreateSchema>
  >({
    initialValues: {
      email: '',
      presetUuid: '',
      management: [],
    },
    schema: userTeamMemberCreateSchema,
    onClose: props.onClose,
    onSubmit: async (values) => {
      const captchaToken = await captcha.getToken();
      await toastAction(createTeamMember(team.uuid, { ...values, captcha: captchaToken }), {
        success: t('pages.account.teams.tabs.members.modal.createMember.toast.invited', {}),
        invalidate: [queryKeys.user.teams.all()],
      });
    },
    onError: (err) => {
      const message = httpErrorToHuman(err);

      if (isAxiosError(err) && err.response?.status === 404) {
        if (message === 'user not found, they must sign in before being added') {
          addToast(t('pages.server.subusers.modal.createSubuser.toast.userMustSignIn', {}), 'error');
          return;
        }
        if (message === 'user not found, an administrator must create their account') {
          addToast(t('pages.server.subusers.modal.createSubuser.toast.userMustBeCreatedByAdmin', {}), 'error');
          return;
        }
      }

      addToast(message, 'error');
    },
  });

  return (
    <FormModal
      title={t('pages.account.teams.tabs.members.modal.createMember.title', {})}
      isDirty={isDirty}
      loading={loading}
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack>
        {!passwordLoginEnabled && (
          <Alert color='blue' icon={faCircleInfo}>
            {t('pages.server.subusers.modal.createSubuser.alert.existingAccountRequired', {})}
          </Alert>
        )}

        <TextInput
          withAsterisk
          label={t('common.form.email', {})}
          description={t('pages.account.teams.tabs.members.modal.createMember.form.emailDescription', {})}
          {...ignorePasswordManagerProps}
          {...form.getInputProps('email')}
        />

        <TeamPresetSelect
          withAsterisk
          label={t('pages.account.teams.tabs.members.form.preset', {})}
          description={t('pages.account.teams.tabs.members.form.presetDescription', {})}
          team={team}
          value={form.values.presetUuid || null}
          onChange={(uuid) => form.setFieldValue('presetUuid', uuid ?? '')}
          error={form.errors.presetUuid}
        />

        <MultiSelect
          label={t('pages.account.teams.tabs.members.form.management', {})}
          description={t('pages.account.teams.tabs.members.form.managementDescription', {})}
          data={grantableTeamManagement(team).map((management) => ({
            value: management,
            label: teamMemberManagementLabelMapping[management](),
          }))}
          {...form.getInputProps('management')}
        />

        <FormModalFooter
          submitLabel={t('pages.account.teams.tabs.members.button.invite', {})}
          loading={loading}
          disabled={!form.isValid() || !captcha.isValid}
          onClose={handleClose}
        >
          <div className='mr-auto w-full sm:w-auto'>
            <Captcha {...captcha.props} />
          </div>
        </FormModalFooter>
      </Stack>
    </FormModal>
  );
}
