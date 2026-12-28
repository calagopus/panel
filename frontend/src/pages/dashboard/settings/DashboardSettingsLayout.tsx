import { faClipboard, faKeyboard, faSliders, faUserSecret } from '@fortawesome/free-solid-svg-icons';
import SubNavigation from '@/elements/navigation/SubNavigation.tsx';
import DashboardPreferences from '@/pages/dashboard/account/DashboardPreferences.tsx';
import DashboardCommandSnippets from '@/pages/dashboard/command-snippets/DashboardCommandSnippets.tsx';
import DashboardSessions from '@/pages/dashboard/sessions/DashboardSessions.tsx';
import DashboardShortcuts from '@/pages/dashboard/shortcuts/DashboardShortcuts.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export function useDashboardSettingsNavigation() {
  const { t } = useTranslations();

  return [
    {
      name: t('pages.account.account.containers.preferences.title', {}),
      icon: faSliders,
      path: '/',
      element: <DashboardPreferences />,
    },
    {
      name: t('pages.account.commandSnippets.title', {}),
      icon: faClipboard,
      path: '/command-snippets',
      element: <DashboardCommandSnippets />,
    },
    {
      name: t('pages.account.sessions.title', {}),
      icon: faUserSecret,
      path: '/sessions',
      element: <DashboardSessions />,
    },
    {
      name: t('pages.account.shortcuts.title', {}),
      icon: faKeyboard,
      path: '/shortcuts',
      element: <DashboardShortcuts />,
    },
  ];
}

export default function DashboardSettingsLayout() {
  const items = useDashboardSettingsNavigation();

  return <SubNavigation baseUrl='/settings' items={items} showTabs={false} />;
}
