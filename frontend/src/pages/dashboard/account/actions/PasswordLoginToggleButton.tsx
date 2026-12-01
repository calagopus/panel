import { useMemo, useState } from 'react';
import { z } from 'zod';
import updatePasswordLogin from '@/api/me/account/updatePasswordLogin.ts';
import Button from '@/elements/buttons/Button.tsx';
import ReauthFields from '@/elements/input/ReauthFields.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import Text from '@/elements/typography/Text.tsx';
import { dashboardPasswordLoginSchema, reauthPasswordSchema } from '@/lib/schemas/dashboard.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function PasswordLoginToggleButton() {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const { user, setUser } = useAuth();

  const disabled = Boolean(user?.passwordLoginDisabled);
  const hasSecurityKey = user!.twoFactorMethods.includes('security_key');

  const [opened, setOpened] = useState(false);

  const schema = useMemo(() => dashboardPasswordLoginSchema.extend({ password: reauthPasswordSchema(true) }), []);

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<
    z.infer<typeof dashboardPasswordLoginSchema>
  >({
    initialValues: {
      password: '',
    },
    schema,
    onClose: () => setOpened(false),
    onSubmit: async (values) => {
      await updatePasswordLogin({ ...values, disabled: !disabled });

      setUser({ ...user!, passwordLoginDisabled: !disabled });
      addToast(t('pages.account.account.containers.passwordLogin.toast.updated', {}), 'success');
    },
  });

  return (
    <>
      <FormModal
        title={
          disabled
            ? t('pages.account.account.containers.passwordLogin.modal.enable.title', {})
            : t('pages.account.account.containers.passwordLogin.modal.disable.title', {})
        }
        opened={opened}
        onClose={handleClose}
        isDirty={isDirty}
        loading={loading}
        onSubmit={handleSubmit}
      >
        <Stack>
          <Text>
            {disabled
              ? t('pages.account.account.containers.passwordLogin.modal.enable.description', {}).md()
              : t('pages.account.account.containers.passwordLogin.modal.disable.description', {}).md()}
          </Text>

          <ReauthFields alwaysShowPassword inputProps={form.getInputProps('password')} />

          <FormModalFooter
            submitLabel={disabled ? t('common.button.enable', {}) : t('common.button.disable', {})}
            submitColor={disabled ? undefined : 'red'}
            loading={loading}
            disabled={!form.isValid()}
            onClose={handleClose}
          />
        </Stack>
      </FormModal>

      <ConditionalTooltip
        enabled={!disabled && !hasSecurityKey}
        label={t('pages.account.account.containers.passwordLogin.tooltip.needsSecurityKey', {})}
      >
        <Button
          color={disabled ? undefined : 'red'}
          onClick={() => setOpened(true)}
          disabled={!disabled && !hasSecurityKey}
        >
          {disabled ? t('common.button.enable', {}) : t('common.button.disable', {})}
        </Button>
      </ConditionalTooltip>
    </>
  );
}
