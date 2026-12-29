import { faArrowUpRightFromSquare, faGraduationCap, faServer } from '@fortawesome/free-solid-svg-icons';
import { type ReactNode, Suspense, useMemo } from 'react';
import { NavLink, Route, Routes } from 'react-router';
import AppIcon from '@/elements/AppIcon.tsx';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import ExtensionSlot from '@/elements/ExtensionSlot.tsx';
import ScreenBlock from '@/elements/feedback/ScreenBlock.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import Container from '@/elements/layout/Container.tsx';
import ServerSwitcher from '@/elements/navigation/ServerSwitcher.tsx';
import Sidebar from '@/elements/navigation/Sidebar.tsx';
import QuickActionsTrigger from '@/elements/quickActions/QuickActionsTrigger.tsx';
import { isAdmin } from '@/lib/auth/permissions.ts';
import { resolveString } from '@/lib/lazy.ts';
import { getAccessibleRoutePaths, to } from '@/lib/routes.ts';
import DashboardHome from '@/pages/dashboard/home/DashboardHome.tsx';
import DashboardHomeAll from '@/pages/dashboard/home/DashboardHomeAll.tsx';
import DashboardHomeGrouped from '@/pages/dashboard/home/DashboardHomeGrouped.tsx';
import { useAdminLinksAtBottom } from '@/plugins/navigation/useAdminLinksAtBottom.ts';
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

export default function DashboardRouter({ isNormal }: { isNormal: boolean }) {
  const { t, language } = useTranslations();
  const { user } = useAuth();
  const [defaultServersTab] = useDefaultServersTab();
  const [adminLinksAtBottom] = useAdminLinksAtBottom();
  const routeOrder = useGlobalStore((state) => state.settings.user?.routeOrder);

  const allAccountRoutes = useMemo(() => {
    const routes = [...accountRoutes, ...window.extensionContext.extensionRegistry.routes.accountRoutes];

    for (const interceptor of window.extensionContext.extensionRegistry.routes.accountRouteInterceptors) {
      interceptor(routes);
    }

    return routes;
  }, []);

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

  const accessibleRoutePaths = useMemo(
    () => getAccessibleRoutePaths(allAccountRoutes, routeOrder),
    [allAccountRoutes, routeOrder],
  );

  const adminLink = isAdmin(user) && (
    <Sidebar.Link to='/admin' end icon={faGraduationCap} name={t('pages.account.admin.title', {})} />
  );

  return (
    <div className='lg:flex h-full'>
      {isNormal && (
        <Sidebar
          header={
            <>
              <NavLink to='/' className='w-full'>
                <AppIcon />
              </NavLink>
              {!user?.suspended && (
                <>
                  <QuickActionsTrigger />
                  <div className='mt-2' />
                  <Sidebar.Link
                    to='/'
                    end
                    icon={faServer}
                    name={t('pages.account.home.title', {})}
                    activeMatches={['/grouped', '/all', '/others']}
                  />
                  {!adminLinksAtBottom && adminLink}
                  <Sidebar.Divider />
                </>
              )}
            </>
          }
          footer={
            <>
              {!user?.suspended && <ServerSwitcher className='mb-2' />}
              {!user?.suspended && adminLinksAtBottom && adminLink && <div className='mb-2'>{adminLink}</div>}
              <Sidebar.Footer />
            </>
          }
        >
          {!user?.suspended &&
            sidebarItems.map((item, index) => {
              if (!item) return null;

              if (item.type === 'divider') {
                return <Sidebar.Divider key={`divider-${index}`} label={item.label} />;
              }

              if (item.type === 'redirect') {
                return (
                  <Sidebar.Link
                    key={`redirect-${index}`}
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
            })}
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
                  <Route element={<DashboardHome />}>
                    <Route path='' element={homeElements[defaultServersTab]} />
                    <Route path='/all' element={homeElements.all} />
                    <Route path='/grouped' element={homeElements.grouped} />
                    <Route element={<AdminPermissionGuard permission='servers.read' />}>
                      <Route path='/others' element={homeElements.others} />
                    </Route>
                  </Route>
                  {allAccountRoutes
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
