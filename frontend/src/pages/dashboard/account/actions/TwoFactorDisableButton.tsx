import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { useMemo, useState } from 'react';
import { z } from 'zod';
import disableTwoFactor from '@/api/me/account/disableTwoFactor.ts';
import Button from '@/elements/buttons/Button.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import ReauthFields from '@/elements/input/ReauthFields.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import Text from '@/elements/typography/Text.tsx';
import { reauthPassword } from '@/lib/auth/reauth.ts';
import { withTwoFactorMethod } from '@/lib/auth/twoFactor.ts';
import { dashboardTwoFactorDisableSchema, reauthPasswordSchema } from '@/lib/schemas/dashboard.ts';
import { useTwoFactorRequirement } from '@/plugins/auth/useTwoFactorRequirement.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';

export default function TwoFactorDisableButton() {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const { user, setUser } = useAuth();
  const twoFactorAcceptedMethods = useGlobalStore((state) => state.settings.app.twoFactorAcceptedMethods);
  const { isLastAcceptedMethod } = useTwoFactorRequirement();

  const [opened, setOpened] = useState(false);

  const schema = useMemo(
    () => dashboardTwoFactorDisableSchema.extend({ password: reauthPasswordSchema(user?.hasPassword) }),
    [user?.hasPassword],
  );

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<
    z.infer<typeof dashboardTwoFactorDisableSchema>
  >({
    initialValues: {
      code: '',
      password: '',
    },
    schema,
    onClose: () => setOpened(false),
    onSubmit: async (values) => {
      await disableTwoFactor({ ...values, password: reauthPassword(user, values.password) });

      addToast(t('pages.account.account.containers.twoFactor.toast.disabled', {}), 'success');
      setUser({ ...withTwoFactorMethod(user!, twoFactorAcceptedMethods, 'totp', false), totpEnabled: false });
    },
  });

  return (
    <>
      <FormModal
        title={t('pages.account.account.containers.twoFactor.modal.disableTwoFactor.title', {})}
        opened={opened}
        onClose={handleClose}
        isDirty={isDirty}
        loading={loading}
        onSubmit={handleSubmit}
      >
        <Stack>
          <Text>{t('pages.account.account.containers.twoFactor.modal.disableTwoFactor.description', {}).md()}</Text>

          {isLastAcceptedMethod('totp') && (
            <Alert color='yellow' icon={faExclamationTriangle}>
              {t('pages.account.account.containers.twoFactor.lastAcceptedMethod', {})}
            </Alert>
          )}

          <TextInput
            withAsterisk
            label={t('common.form.authenticationCode', {})}
            placeholder='000000'
            autoComplete='one-time-code'
            {...form.getInputProps('code')}
          />

          <ReauthFields inputProps={form.getInputProps('password')} />

          <FormModalFooter
            submitLabel={t('common.button.disable', {})}
            submitColor='red'
            loading={loading}
            disabled={!form.isValid()}
            onClose={handleClose}
          />
        </Stack>
      </FormModal>

      <Button color='red' onClick={() => setOpened(true)}>
        {t('common.button.disableTwoFactor', {})}
      </Button>
    </>
  );
}
