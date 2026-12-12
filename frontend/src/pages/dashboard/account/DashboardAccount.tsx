import { faEnvelopeCircleCheck, faLock, faShieldAlt } from '@fortawesome/free-solid-svg-icons';
import classNames from 'classnames';
import { useState } from 'react';
import resendEmailVerification from '@/api/me/account/resendEmailVerification.ts';
import Button from '@/elements/buttons/Button.tsx';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import ExtensionSlot from '@/elements/ExtensionSlot.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import { useTwoFactorRequirement } from '@/plugins/auth/useTwoFactorRequirement.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import AccountContainer from './AccountContainer.tsx';
import AvatarContainer from './AvatarContainer.tsx';
import DeleteAccountContainer from './DeleteAccountContainer.tsx';
import EmailContainer from './EmailContainer.tsx';
import PasswordContainer from './PasswordContainer.tsx';
import PasswordLoginContainer from './PasswordLoginContainer.tsx';
import PreferencesContainer from './PreferencesContainer.tsx';
import TwoFactorContainer from './TwoFactorContainer.tsx';
export type { AccountCardProps } from '@/elements/containers/AccountCard.tsx';

export default function DashboardAccount() {
  const { t } = useTranslations();
  const { user } = useAuth();
  const toastAction = useToastAction();
  const { availableAcceptedMethods, acceptedMethodsList } = useTwoFactorRequirement();

  const [resending, setResending] = useState(false);

  const requireTwoFactorActivation = Boolean(user?.requireTwoFactor && !user?.twoFactorSatisfied);
  const requireEmailVerification = Boolean(user?.requireEmailVerification && !user?.emailVerified);
  const requireCredentialVerification = Boolean(
    user?.requireEmailVerificationForCredentials && !user?.emailVerified && !requireEmailVerification,
  );
  const frozen = Boolean(user?.frozen);

  const doResendVerification = async () => {
    setResending(true);
    await toastAction.safe(resendEmailVerification(), {
      success: ({ email }) => t('pages.account.account.alert.verifyEmail.sent', { email }),
    });
    setResending(false);
  };

  return (
    <AccountContentContainer
      title={t('pages.account.account.title', {})}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.account.container}
    >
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

      <div
        className={classNames(
          'grid grid-cols-1 md:grid-cols-3 gap-4',
          frozen && 'pointer-events-none select-none blur-sm opacity-60',
        )}
        aria-disabled={frozen}
      >
        <ExtensionSlot
          components={
            window.extensionContext.extensionRegistry.pages.dashboard.account.accountContainers.prependedComponents
          }
          name='account-accountContainer-prepended'
          props={{ requireTwoFactorActivation }}
        />

        <PasswordContainer requireTwoFactorActivation={requireTwoFactorActivation} />
        <EmailContainer
          requireTwoFactorActivation={
            requireTwoFactorActivation && !requireEmailVerification && !requireCredentialVerification
          }
        />
        <TwoFactorContainer />
        <PasswordLoginContainer requireTwoFactorActivation={requireTwoFactorActivation} />
        <AccountContainer requireTwoFactorActivation={requireTwoFactorActivation} />
        <PreferencesContainer requireTwoFactorActivation={requireTwoFactorActivation} />
        <AvatarContainer requireTwoFactorActivation={requireTwoFactorActivation} />
        <DeleteAccountContainer requireTwoFactorActivation={requireTwoFactorActivation} />

        <ExtensionSlot
          components={
            window.extensionContext.extensionRegistry.pages.dashboard.account.accountContainers.appendedComponents
          }
          name='account-accountContainer-appended'
          props={{ requireTwoFactorActivation }}
        />
      </div>
    </AccountContentContainer>
  );
}
