import { useMemo, useState } from 'react';
import { z } from 'zod';
import deleteAccount from '@/api/me/account/deleteAccount.ts';
import Button from '@/elements/buttons/Button.tsx';
import ReauthFields from '@/elements/input/ReauthFields.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import Text from '@/elements/typography/Text.tsx';
import { dashboardDeleteAccountSchema, reauthPasswordSchema } from '@/lib/schemas/dashboard.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function DeleteAccountButton() {
  const { t } = useTranslations();
  const { user } = useAuth();

  const [opened, setOpened] = useState(false);

  const schema = useMemo(
    () => dashboardDeleteAccountSchema.extend({ password: reauthPasswordSchema(user!.hasPassword) }),
    [user!.hasPassword],
  );

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<
    z.infer<typeof dashboardDeleteAccountSchema>
  >({
    initialValues: {
      password: '',
    },
    schema,
    onClose: () => setOpened(false),
    onSubmit: async (values) => {
      await deleteAccount(values);

      window.location.href = '/';
    },
  });

  return (
    <>
      <FormModal
        title={t('pages.account.account.containers.deleteAccount.modal.title', {})}
        opened={opened}
        onClose={handleClose}
        isDirty={isDirty}
        loading={loading}
        onSubmit={handleSubmit}
      >
        <Stack>
          <Text>{t('pages.account.account.containers.deleteAccount.modal.description', {}).md()}</Text>

          <ReauthFields inputProps={form.getInputProps('password')} />

          <FormModalFooter
            submitLabel={t('common.button.delete', {})}
            submitColor='red'
            loading={loading}
            disabled={!form.isValid()}
            onClose={handleClose}
          />
        </Stack>
      </FormModal>

      <ConditionalTooltip
        enabled={user!.admin}
        label={t('pages.account.account.containers.deleteAccount.tooltip.admin', {})}
      >
        <Button color='red' onClick={() => setOpened(true)} disabled={user!.admin}>
          {t('common.button.delete', {})}
        </Button>
      </ConditionalTooltip>
    </>
  );
}
