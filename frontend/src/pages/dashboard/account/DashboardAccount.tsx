import classNames from 'classnames';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import ExtensionSlot from '@/elements/ExtensionSlot.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import AccountAlerts from './AccountAlerts.tsx';
import AccountContainer from './AccountContainer.tsx';
import AvatarContainer from './AvatarContainer.tsx';
import DeleteAccountContainer from './DeleteAccountContainer.tsx';
import EmailContainer from './EmailContainer.tsx';
import useAccountRequirements from './useAccountRequirements.ts';
export type { AccountCardProps } from '@/elements/containers/AccountCard.tsx';

export default function DashboardAccount() {
  const { t } = useTranslations();
  const { requireTwoFactorActivation, requireEmailVerification, requireCredentialVerification, frozen } =
    useAccountRequirements();

  return (
    <AccountContentContainer
      title={t('pages.account.profile.title', {})}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.account.container}
    >
      <AccountAlerts />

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

        <AccountContainer requireTwoFactorActivation={requireTwoFactorActivation} />
        <EmailContainer
          requireTwoFactorActivation={
            requireTwoFactorActivation && !requireEmailVerification && !requireCredentialVerification
          }
        />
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
