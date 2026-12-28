import { faServer, faUsers } from '@fortawesome/free-solid-svg-icons';
import { Outlet, useLocation } from 'react-router';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import SubNavigation, { type ItemProp } from '@/elements/navigation/SubNavigation.tsx';
import { type ServersTab, useDefaultServersTab } from '@/plugins/server/useDefaultServersTab.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function DashboardHome() {
  const { t } = useTranslations();
  const { pathname } = useLocation();
  const [defaultServersTab] = useDefaultServersTab();
  const { containerAll, containerGrouped } = window.extensionContext.extensionRegistry.pages.dashboard.home;

  const tabPath = (tab: ServersTab) => (tab === 'all' ? '/instances' : `/instances/${tab}`);

  const tabs: ItemProp[] = [
    { name: t('pages.account.home.tabs.allServers.title', {}), icon: faServer, link: tabPath('all') },
    { name: t('pages.account.home.tabs.groupedServers.title', {}), icon: faServer, link: tabPath('grouped') },
    {
      name: t('pages.account.home.tabs.otherServers.title', {}),
      icon: faUsers,
      link: tabPath('others'),
      permission: 'servers.read',
    },
  ];

  return (
    <AccountContentContainer
      title={t('pages.account.home.title', {})}
      registry={pathname === tabPath('grouped') ? containerGrouped : containerAll}
    >
      <SubNavigation
        baseUrl='/'
        items={tabs.sort(
          (a, b) =>
            Number(b.link === tabPath(defaultServersTab)) - Number(a.link === tabPath(defaultServersTab)),
        )}
      >
        <Outlet />
      </SubNavigation>
    </AccountContentContainer>
  );
}
