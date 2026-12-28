import classNames from 'classnames';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import AccountAlerts from './AccountAlerts.tsx';
import PasswordContainer from './PasswordContainer.tsx';
import PasswordLoginContainer from './PasswordLoginContainer.tsx';
import TwoFactorContainer from './TwoFactorContainer.tsx';
import useAccountRequirements from './useAccountRequirements.ts';

export default function DashboardSecurity() {
  const { t } = useTranslations();
  const { requireTwoFactorActivation, frozen } = useAccountRequirements();

  return (
    <AccountContentContainer
      title={t('pages.account.security.title', {})}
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
        <PasswordContainer requireTwoFactorActivation={requireTwoFactorActivation} />
        <TwoFactorContainer />
        <PasswordLoginContainer requireTwoFactorActivation={requireTwoFactorActivation} />
      </div>
    </AccountContentContainer>
  );
}
