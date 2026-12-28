import { faEnvelopeCircleCheck, faLock, faShieldAlt } from '@fortawesome/free-solid-svg-icons';
import { useState } from 'react';
import resendEmailVerification from '@/api/me/account/resendEmailVerification.ts';
import Button from '@/elements/buttons/Button.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import useAccountRequirements from './useAccountRequirements.ts';

export default function AccountAlerts() {
  const { t } = useTranslations();
  const toastAction = useToastAction();
  const {
    user,
    availableAcceptedMethods,
    acceptedMethodsList,
    requireTwoFactorActivation,
    requireEmailVerification,
    requireCredentialVerification,
    frozen,
  } = useAccountRequirements();
  const [resending, setResending] = useState(false);

  const doResendVerification = async () => {
    setResending(true);
    await toastAction.safe(resendEmailVerification(), {
      success: ({ email }) => t('pages.account.account.alert.verifyEmail.sent', { email }),
    });
    setResending(false);
  };

  return (
    <>
      {frozen && (
        <Alert icon={faLock} title={t('pages.account.account.alert.frozen.title', {})} color='red' mb='md'>
          {t('pages.account.account.alert.frozen.description', {})}
        </Alert>
      )}

      {(requireEmailVerification || requireCredentialVerification) && !frozen && (
        <Alert
          icon={faEnvelopeCircleCheck}
          title={t('pages.account.account.alert.verifyEmail.title', {})}
          color='red'
          mb='md'
        >
          <Stack align='flex-start'>
            {requireEmailVerification
              ? t('pages.account.account.alert.verifyEmail.description', { email: user?.email ?? '' }).md()
              : t('pages.account.account.alert.verifyEmail.descriptionCredentials', { email: user?.email ?? '' }).md()}
            <Button size='xs' loading={resending} onClick={doResendVerification}>
              {t('pages.account.account.alert.verifyEmail.button.resend', {})}
            </Button>
          </Stack>
        </Alert>
      )}

      {requireTwoFactorActivation && !frozen && (
        <Alert
          icon={faShieldAlt}
          title={t('pages.account.account.alert.requireTwoFactor.title', {})}
          color='red'
          mb='md'
        >
          {availableAcceptedMethods.length > 0
            ? t('pages.account.account.alert.requireTwoFactor.description', { methods: acceptedMethodsList }).md()
            : t('pages.account.account.alert.requireTwoFactor.descriptionNoMethods', {})}
        </Alert>
      )}
    </>
  );
}
