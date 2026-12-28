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

  const link = (tab: ServersTab) => (tab === defaultServersTab ? '/' : `/${tab}`);

  const tabs: ItemProp[] = [
    { name: t('pages.account.home.tabs.allServers.title', {}), icon: faServer, link: link('all') },
    { name: t('pages.account.home.tabs.groupedServers.title', {}), icon: faServer, link: link('grouped') },
    {
      name: t('pages.account.home.tabs.otherServers.title', {}),
      icon: faUsers,
      link: link('others'),
      permission: 'servers.read',
    },
  ];

  return (
    <AccountContentContainer
      title={t('pages.account.home.title', {})}
      registry={['/grouped', link('grouped')].includes(pathname) ? containerGrouped : containerAll}
    >
      <SubNavigation baseUrl='/' items={tabs.sort((a, b) => Number(b.link === '/') - Number(a.link === '/'))}>
        <Outlet />
      </SubNavigation>
    </AccountContentContainer>
  );
}
