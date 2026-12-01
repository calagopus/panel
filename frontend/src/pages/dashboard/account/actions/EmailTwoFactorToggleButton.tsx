import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { useModalsStack } from '@mantine/core';
import { useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import { httpErrorToHuman } from '@/api/axios.ts';
import disableEmailTwoFactor from '@/api/me/account/disableEmailTwoFactor.ts';
import enableEmailTwoFactor from '@/api/me/account/enableEmailTwoFactor.ts';
import Button from '@/elements/buttons/Button.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import ReauthFields from '@/elements/input/ReauthFields.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { Modal } from '@/elements/modals/Modal.tsx';
import RecoveryCodesModal from '@/elements/modals/RecoveryCodesModal.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import Text from '@/elements/typography/Text.tsx';
import { reauthPassword } from '@/lib/auth/reauth.ts';
import { withTwoFactorMethod } from '@/lib/auth/twoFactor.ts';
import { dashboardEmailTwoFactorToggleSchema, reauthPasswordSchema } from '@/lib/schemas/dashboard.ts';
import { useTwoFactorRequirement } from '@/plugins/auth/useTwoFactorRequirement.ts';
import { useAsyncForm } from '@/plugins/form/useAsyncForm.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';

const UNAVAILABLE_ERROR = 'email two-factor authentication is not available';

export default function EmailTwoFactorToggleButton() {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const { user, setUser } = useAuth();
  const twoFactorAcceptedMethods = useGlobalStore((state) => state.settings.app.twoFactorAcceptedMethods);
  const { isLastAcceptedMethod } = useTwoFactorRequirement();

  const enabled = Boolean(user?.emailTwoFactorEnabled);

  const stageStack = useModalsStack(['toggle', 'recovery']);

  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [unavailable, setUnavailable] = useState(false);

  const setEmailTwoFactor = (value: boolean) =>
    setUser({
      ...withTwoFactorMethod(user!, twoFactorAcceptedMethods, 'email', value),
      emailTwoFactorEnabled: value,
    });

  const schema = useMemo(
    () => dashboardEmailTwoFactorToggleSchema.extend({ password: reauthPasswordSchema(user?.hasPassword) }),
    [user?.hasPassword],
  );

  const { form, handleSubmit, loading } = useAsyncForm<z.infer<typeof dashboardEmailTwoFactorToggleSchema>>({
    initialValues: {
      password: '',
    },
    schema,
    onSubmit: async (values) => {
      const data = { ...values, password: reauthPassword(user, values.password) };

      if (enabled) {
        await disableEmailTwoFactor(data);
        addToast(t('pages.account.account.containers.emailTwoFactor.toast.disabled', {}), 'success');
        stageStack.closeAll();
        setEmailTwoFactor(false);
      } else {
        const { recoveryCodes } = await enableEmailTwoFactor(data);
        setRecoveryCodes(recoveryCodes);
        stageStack.open('recovery');
      }
    },
    onError: (error) => {
      const message = httpErrorToHuman(error);

      if (!enabled && message === UNAVAILABLE_ERROR) {
        setUnavailable(true);
        stageStack.closeAll();
        addToast(t('pages.account.account.containers.emailTwoFactor.tooltip.unavailable', {}), 'error');
        return;
      }

      addToast(message, 'error');
    },
  });

  useEffect(() => {
    if (!stageStack.state.toggle) {
      setRecoveryCodes([]);
      form.reset();
    }
  }, [stageStack.state.toggle]);

  const finishEnabling = () => {
    setEmailTwoFactor(true);
    stageStack.closeAll();
  };

  return (
    <>
      <Modal.Stack>
        <FormModal
          {...stageStack.register('toggle')}
          title={
            enabled
              ? t('pages.account.account.containers.emailTwoFactor.modal.disable.title', {})
              : t('pages.account.account.containers.emailTwoFactor.modal.enable.title', {})
          }
          loading={loading}
          onSubmit={handleSubmit}
        >
          <Stack>
            <Text>
              {enabled
                ? t('pages.account.account.containers.emailTwoFactor.modal.disable.description', {}).md()
                : t('pages.account.account.containers.emailTwoFactor.modal.enable.description', {
                    email: user?.email ?? '',
                  }).md()}
            </Text>

            {enabled && isLastAcceptedMethod('email') && (
              <Alert color='yellow' icon={faExclamationTriangle}>
                {t('pages.account.account.containers.twoFactor.lastAcceptedMethod', {})}
              </Alert>
            )}

            <ReauthFields inputProps={form.getInputProps('password')} />

            <FormModalFooter
              submitLabel={enabled ? t('common.button.disable', {}) : t('common.button.enable', {})}
              submitColor={enabled ? 'red' : undefined}
              loading={loading}
              disabled={!form.isValid()}
              onClose={() => stageStack.closeAll()}
            />
          </Stack>
        </FormModal>

        <RecoveryCodesModal {...stageStack.register('recovery')} codes={recoveryCodes} onClose={finishEnabling} />
      </Modal.Stack>

      <ConditionalTooltip
        enabled={!enabled && unavailable}
        label={t('pages.account.account.containers.emailTwoFactor.tooltip.unavailable', {})}
      >
        <Button
          color={enabled ? 'red' : undefined}
          disabled={!enabled && unavailable}
          onClick={() => stageStack.open('toggle')}
        >
          {enabled
            ? t('pages.account.account.containers.twoFactor.button.disableEmail', {})
            : t('pages.account.account.containers.twoFactor.button.enableEmail', {})}
        </Button>
      </ConditionalTooltip>
    </>
  );
}
