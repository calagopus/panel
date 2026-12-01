import { ModalProps } from '@mantine/core';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import createTeam from '@/api/me/teams/createTeam.ts';
import TextArea from '@/elements/input/TextArea.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userTeamUpdateSchema } from '@/lib/schemas/user/teams.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function TeamCreateModal(props: ModalProps) {
  const { t } = useTranslations();
  const toastAction = useToastAction();
  const navigate = useNavigate();

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<z.infer<typeof userTeamUpdateSchema>>({
    initialValues: {
      name: '',
      description: '',
    },
    schema: userTeamUpdateSchema,
    onClose: props.onClose,
    onSubmit: async (values) => {
      const team = await toastAction(createTeam(values), {
        success: t('pages.account.teams.modal.createTeam.toast.created', {}),
        invalidate: [queryKeys.user.teams.all()],
      });
      navigate(`/account/teams/${team.uuid}/presets`);
    },
  });

  return (
    <FormModal
      title={t('pages.account.teams.modal.createTeam.title', {})}
      isDirty={isDirty}
      loading={loading}
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack>
        <TextInput withAsterisk label={t('common.form.name', {})} {...form.getInputProps('name')} />

        <TextArea label={t('common.form.description', {})} rows={3} {...form.getInputProps('description')} />

        <FormModalFooter
          submitLabel={t('common.button.create', {})}
          loading={loading}
          disabled={!form.isValid()}
          onClose={handleClose}
        />
      </Stack>
    </FormModal>
  );
}
