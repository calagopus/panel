import classNames from 'classnames';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import AccountAlerts from './AccountAlerts.tsx';
import PreferencesContainer from './PreferencesContainer.tsx';
import useAccountRequirements from './useAccountRequirements.ts';

export default function DashboardPreferences() {
  const { t } = useTranslations();
  const { requireTwoFactorActivation, frozen } = useAccountRequirements();

  return (
    <AccountContentContainer
      title={t('pages.account.account.containers.preferences.title', {})}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.account.container}
    >
      <AccountAlerts />
      <div
        className={classNames(frozen && 'pointer-events-none select-none blur-sm opacity-60')}
        aria-disabled={frozen}
      >
        <PreferencesContainer requireTwoFactorActivation={requireTwoFactorActivation} />
      </div>
    </AccountContentContainer>
  );
}
