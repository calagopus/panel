import {
  faArrowUpRightFromSquare,
  faBriefcase,
  faCompass,
  faCreditCard,
  faCog,
  faHouse,
  faLifeRing,
  faPeopleGroup,
  faReply,
  faServer,
} from '@fortawesome/free-solid-svg-icons';
import { type ReactNode, Suspense, useMemo } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useParams } from 'react-router';
import type { ItemProp } from '@/elements/navigation/SubNavigation.tsx';
import AppIcon from '@/elements/AppIcon.tsx';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import ExtensionSlot from '@/elements/ExtensionSlot.tsx';
import ScreenBlock from '@/elements/feedback/ScreenBlock.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import Container from '@/elements/layout/Container.tsx';
import Sidebar from '@/elements/navigation/Sidebar.tsx';
import QuickActionsTrigger from '@/elements/quickActions/QuickActionsTrigger.tsx';
import { resolveString } from '@/lib/lazy.ts';
import { getAccessibleRoutePaths, to } from '@/lib/routes.ts';
import DashboardAccountLayout, {
  useDashboardAccountNavigation,
} from '@/pages/dashboard/account/DashboardAccountLayout.tsx';
import DashboardActivity from '@/pages/dashboard/activity/DashboardActivity.tsx';
import DashboardApiKeysCreate from '@/pages/dashboard/api-keys/DashboardApiKeysCreate.tsx';
import DashboardApiKeysUpdate from '@/pages/dashboard/api-keys/DashboardApiKeysUpdate.tsx';
import DashboardHome from '@/pages/dashboard/home/DashboardHome.tsx';
import DashboardHomeAll from '@/pages/dashboard/home/DashboardHomeAll.tsx';
import DashboardHomeGrouped from '@/pages/dashboard/home/DashboardHomeGrouped.tsx';
import DashboardOverview from '@/pages/dashboard/overview/DashboardOverview.tsx';
import DashboardSettingsLayout, {
  useDashboardSettingsNavigation,
} from '@/pages/dashboard/settings/DashboardSettingsLayout.tsx';
import DashboardPlaceholder from '@/pages/dashboard/shell/DashboardPlaceholder.tsx';
import DashboardTeams from '@/pages/dashboard/teams/DashboardTeams.tsx';
import DashboardTeamView from '@/pages/dashboard/teams/DashboardTeamView.tsx';
import { type ServersTab, useDefaultServersTab } from '@/plugins/server/useDefaultServersTab.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import AdminPermissionGuard from '@/routers/guards/AdminPermissionGuard.tsx';
import accountRoutes from '@/routers/routes/accountRoutes.ts';
import { useGlobalStore } from '@/stores/global.ts';

const homeElements: Record<ServersTab, ReactNode> = {
  all: <DashboardHomeAll />,
  grouped: <DashboardHomeGrouped />,
  others: <DashboardHomeAll key='others' others />,
};

const ALWAYS_ROUTED_ACCOUNT_PATHS = ['/', '/security-keys'];
const coreAccountRouteSet = new Set(accountRoutes);

function LegacyTeamRedirect() {
  const params = useParams();
  const { search, hash } = useLocation();
  const id = params.id ?? '';
  const rest = params['*'];

  return <Navigate to={`/teams/${id}${rest ? `/${rest}` : ''}${search}${hash}`} replace />;
}

function SectionSidebarLinks({ items, baseUrl }: { items: ItemProp[]; baseUrl: string }) {
  return items.map((item) => {
    if (!item.path) return null;

    return (
      <Sidebar.Link
        key={item.path}
        to={to(item.path, baseUrl)}
        end={item.end ?? true}
        icon={item.icon}
        name={resolveString(item.name)}
      />
    );
  });
}

export default function DashboardRouter({ isNormal }: { isNormal: boolean }) {
  const { t, language } = useTranslations();
  const { user } = useAuth();
  const [defaultServersTab] = useDefaultServersTab();
  const routeOrder = useGlobalStore((state) => state.settings.user?.routeOrder);
  const { pathname } = useLocation();
  const accountNavigation = useDashboardAccountNavigation();
  const settingsNavigation = useDashboardSettingsNavigation();
  const isAccountSection = pathname === '/account' || pathname.startsWith('/account/');
  const isSettingsSection = pathname === '/settings' || pathname.startsWith('/settings/');
  const isSectionSidebar = isAccountSection || isSettingsSection;

  const allAccountRoutes = useMemo(() => {
    const routes = [...accountRoutes, ...window.extensionContext.extensionRegistry.routes.accountRoutes];

    for (const interceptor of window.extensionContext.extensionRegistry.routes.accountRouteInterceptors) {
      interceptor(routes);
    }

    return routes;
  }, []);

  const extensionAccountRoutes = useMemo(
    () => allAccountRoutes.filter((route) => !coreAccountRouteSet.has(route)),
    [allAccountRoutes],
  );

  const sidebarItems = useMemo(() => {
    if (!routeOrder) {
      return allAccountRoutes
        .filter((route) => !!route.name && (!route.filter || route.filter()))
        .map((route) => ({ type: 'route' as const, route, icon: null }));
    }

    return routeOrder
      .map((item) => {
        if (item.type === 'route') {
          const route = allAccountRoutes.find((r) => r.path === item.path);
          if (!route || !route.name || (route.filter && !route.filter())) return null;
          return { type: 'route' as const, route, icon: item.icon };
        }

        if (item.type === 'divider') {
          const label = (language !== 'en' && item.nameTranslations[language]) || item.name || undefined;
          return { type: 'divider' as const, label };
        }

        if (item.type === 'redirect') {
          const name = (language !== 'en' && item.nameTranslations[language]) || item.name;
          return { type: 'redirect' as const, name, destination: item.destination, icon: item.icon };
        }

        return null;
      })
      .filter(Boolean);
  }, [routeOrder, allAccountRoutes, language]);

  const extensionSidebarItems = useMemo(
    () =>
      sidebarItems.filter((item) => {
        if (!item) return false;
        if (item.type === 'route') {
          const route = item.route;
          return !!route && !accountRoutes.some((coreRoute) => coreRoute.path === route.path);
        }
        return item.type === 'redirect';
      }),
    [sidebarItems],
  );

  const accessibleRoutePaths = useMemo(
    () => getAccessibleRoutePaths(allAccountRoutes, routeOrder),
    [allAccountRoutes, routeOrder],
  );

  const instancesPath =
    defaultServersTab === 'grouped'
      ? '/instances/grouped'
      : defaultServersTab === 'others'
        ? '/instances/others'
        : '/instances';

  const extensionSidebarLinks = extensionSidebarItems.map((item, index) => {
    if (!item) return null;

    if (item.type === 'divider') {
      return <Sidebar.Divider key={`extension-divider-${index}`} label={item.label} />;
    }

    if (item.type === 'redirect') {
      return (
        <Sidebar.Link
          key={`extension-redirect-${index}`}
          to={item.destination}
          icon={faArrowUpRightFromSquare}
          customIcon={item.icon}
          name={item.name}
        />
      );
    }

    const { route } = item;
    return (
      <Sidebar.Link
        key={route.path}
        to={to(route.path, '/account')}
        end={route.exact}
        icon={route.icon}
        customIcon={item.icon}
        name={resolveString(route.name)}
        activeMatches={route.activeMatches}
      />
    );
  });

  return (
    <div className='lg:flex h-full'>
      {isNormal && (
        <Sidebar
          header={
            <>
              <NavLink to='/overview' className='w-full'>
                <AppIcon />
              </NavLink>
              {!user?.suspended && (
                <>
                  <QuickActionsTrigger />
                  <div className='mt-2' />
                  {isSectionSidebar && (
                    <>
                      <Sidebar.Link to='/overview' end icon={faReply} name={t('common.button.back', {})} />
                      <Sidebar.Divider />
                    </>
                  )}
                </>
              )}
            </>
          }
          footer={<Sidebar.Footer />}
        >
          {!user?.suspended &&
            (isSectionSidebar ? (
              isAccountSection ? (
                <>
                  <SectionSidebarLinks items={accountNavigation} baseUrl='/account' />
                  {extensionSidebarLinks}
                </>
              ) : (
                <SectionSidebarLinks items={settingsNavigation} baseUrl='/settings' />
              )
            ) : (
              <>
                <Sidebar.Link to='/overview' end icon={faHouse} name={t('pages.account.overview.title', {})} />
                <Sidebar.Link
                  to={instancesPath}
                  end
                  icon={faServer}
                  name={t('pages.account.home.title', {})}
                  activeMatches={['/instances/grouped', '/instances/others', '/all', '/grouped', '/others']}
                />
                <Sidebar.Link to='/billing' end icon={faCreditCard} name={t('pages.account.billing.title', {})} />

                <Sidebar.Divider />

                <Sidebar.Link
                  to='/teams'
                  end
                  icon={faPeopleGroup}
                  name={t('pages.account.teams.title', {})}
                  activeMatches={['/teams/*']}
                />
                <Sidebar.Link to='/explore' end icon={faCompass} name={t('pages.account.explore.title', {})} />
                <Sidebar.Link
                  to='/activity'
                  end
                  icon={faBriefcase}
                  name={t('pages.account.activity.title', {})}
                  activeMatches={['/account/activity']}
                />
                <Sidebar.Link
                  to='/settings'
                  end
                  icon={faCog}
                  name={t('pages.account.settings.title', {})}
                  activeMatches={['/settings/*']}
                />
                <Sidebar.Link to='/support' end icon={faLifeRing} name={t('pages.account.support.title', {})} />

                {extensionSidebarLinks}
              </>
            ))}
        </Sidebar>
      )}

      <div
        id='dashboard-root'
        className={isNormal ? 'max-w-[100vw] min-w-0 flex-1 lg:ml-0' : 'flex-1 lg:ml-0 overflow-auto h-full'}
      >
        <Container isNormal={isNormal}>
          {user?.suspended ? (
            <ScreenBlock
              title={t('elements.screenBlock.suspended.title', {})}
              content={t('elements.screenBlock.suspended.content', {})}
            />
          ) : (
            <>
              <ExtensionSlot
                components={window.extensionContext.extensionRegistry.pages.dashboard.prependedComponents}
                name='dashboard-prepended-component'
              />

              <Suspense fallback={<Spinner.Centered />}>
                <Routes>
                  <Route path='' element={<DashboardOverview />} />
                  <Route path='/overview' element={<DashboardOverview />} />
                  <Route element={<DashboardHome />}>
                    <Route path='/instances' element={homeElements.all} />
                    <Route path='/instances/grouped' element={homeElements.grouped} />
                    <Route element={<AdminPermissionGuard permission='servers.read' />}>
                      <Route path='/instances/others' element={homeElements.others} />
                    </Route>
                  </Route>
                  <Route
                    path='/billing'
                    element={
                      <DashboardPlaceholder
                        title={t('pages.account.billing.title', {})}
                        description={t('pages.account.billing.description', {})}
                      />
                    }
                  />
                  <Route path='/all' element={<Navigate to='/instances' replace />} />
                  <Route path='/grouped' element={<Navigate to='/instances/grouped' replace />} />
                  <Route path='/others' element={<Navigate to='/instances/others' replace />} />
                  <Route path='/activity' element={<DashboardActivity />} />
                  <Route path='/settings/activity' element={<Navigate to='/activity' replace />} />
                  <Route path='/account/*' element={<DashboardAccountLayout />} />
                  <Route path='/settings/*' element={<DashboardSettingsLayout />} />
                  <Route path='/teams' element={<DashboardTeams />} />
                  <Route path='/teams/:id/*' element={<DashboardTeamView />} />
                  <Route
                    path='/explore'
                    element={
                      <DashboardPlaceholder
                        title={t('pages.account.explore.title', {})}
                        description={t('pages.account.explore.description', {})}
                      />
                    }
                  />
                  <Route
                    path='/support'
                    element={
                      <DashboardPlaceholder
                        title={t('pages.account.support.title', {})}
                        description={t('pages.account.support.description', {})}
                      />
                    }
                  />

                  <Route
                    path='/account/command-snippets'
                    element={<Navigate to='/settings/command-snippets' replace />}
                  />
                  <Route path='/account/sessions' element={<Navigate to='/settings/sessions' replace />} />
                  <Route path='/account/shortcuts' element={<Navigate to='/settings/shortcuts' replace />} />
                  <Route path='/account/activity' element={<Navigate to='/activity' replace />} />
                  <Route path='/account/teams' element={<Navigate to='/teams' replace />} />
                  <Route path='/account/teams/:id/*' element={<LegacyTeamRedirect />} />
                  <Route path='/account/api-keys/create' element={<DashboardApiKeysCreate />} />
                  <Route path='/account/api-keys/update' element={<DashboardApiKeysUpdate />} />

                  {extensionAccountRoutes
                    .filter((route) => !route.filter || route.filter())
                    .filter(
                      (route) =>
                        !accessibleRoutePaths ||
                        accessibleRoutePaths.has(route.path) ||
                        ALWAYS_ROUTED_ACCOUNT_PATHS.includes(route.path),
                    )
                    .map(({ path, element: Element }) => (
                      <Route key={path} path={`/account/${path}`.replace('//', '/')} element={<Element />} />
                    ))}

                  <Route
                    path='*'
                    element={
                      <AccountContentContainer title={t('elements.screenBlock.notFound.title', {})}>
                        <ScreenBlock
                          title={t('elements.screenBlock.notFound.title', {})}
                          content={t('elements.screenBlock.notFound.content', {})}
                        />
                      </AccountContentContainer>
                    }
                  />
                </Routes>
              </Suspense>

              <ExtensionSlot
                components={window.extensionContext.extensionRegistry.pages.dashboard.appendedComponents}
                name='dashboard-appended-component'
              />
            </>
          )}
        </Container>
      </div>
    </div>
  );
}
