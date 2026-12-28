import { faCloud, faFingerprint, faKey, faLock, faUnlockKeyhole, faUser } from '@fortawesome/free-solid-svg-icons';
import SubNavigation from '@/elements/navigation/SubNavigation.tsx';
import DashboardApiKeys from '@/pages/dashboard/api-keys/DashboardApiKeys.tsx';
import DashboardOAuthLinks from '@/pages/dashboard/oauth-links/DashboardOAuthLinks.tsx';
import DashboardSecurityKeys from '@/pages/dashboard/security-keys/DashboardSecurityKeys.tsx';
import DashboardSshKeys from '@/pages/dashboard/ssh-keys/DashboardSshKeys.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import DashboardAccount from './DashboardAccount.tsx';
import DashboardSecurity from './DashboardSecurity.tsx';

export function useDashboardAccountNavigation() {
  const { t } = useTranslations();

  return [
    {
      name: t('pages.account.profile.title', {}),
      icon: faUser,
      path: '/',
      element: <DashboardAccount />,
    },
    {
      name: t('pages.account.security.title', {}),
      icon: faLock,
      path: '/security',
      element: <DashboardSecurity />,
    },
    {
      name: t('pages.account.securityKeys.title', {}),
      icon: faUnlockKeyhole,
      path: '/security-keys',
      element: <DashboardSecurityKeys />,
    },
    {
      name: t('pages.account.sshKeys.title', {}),
      icon: faKey,
      path: '/ssh-keys',
      element: <DashboardSshKeys />,
    },
    {
      name: t('pages.account.oauthLinks.title', {}),
      icon: faFingerprint,
      path: '/oauth-links',
      element: <DashboardOAuthLinks />,
    },
    {
      name: t('pages.account.apiKeys.title', {}),
      icon: faCloud,
      path: '/api-keys',
      element: <DashboardApiKeys />,
    },
  ];
}

export default function DashboardAccountLayout() {
  const items = useDashboardAccountNavigation();

  return <SubNavigation baseUrl='/account' items={items} showTabs={false} />;
}
