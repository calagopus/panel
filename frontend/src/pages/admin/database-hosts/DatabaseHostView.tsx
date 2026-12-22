import { faCog, faDatabase, faHouse } from '@fortawesome/free-solid-svg-icons';
import getDatabaseHost from '@/api/admin/database-hosts/getDatabaseHost.ts';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import SubNavigation from '@/elements/navigation/SubNavigation.tsx';
import ResourceView from '@/elements/ResourceView.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import AdminDatabaseHostDatabases from '@/pages/admin/database-hosts/databases/AdminDatabaseHostDatabases.tsx';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useRouteParams } from '@/plugins/useRouteParams.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import DatabaseHostCreateOrUpdate from './DatabaseHostCreateOrUpdate.tsx';
import DatabaseHostOverview from './overview/DatabaseHostOverview.tsx';

export default function DatabaseHostView() {
  const { t } = useTranslations();
  const params = useRouteParams<'id'>();

  const resource = useResource({
    queryKey: queryKeys.admin.databaseHosts.detail(params.id!),
    queryFn: () => getDatabaseHost(params.id!),
  });

  return (
    <ResourceView resource={resource}>
      {(databaseHost) => (
        <AdminContentContainer
          title={databaseHost.name}
          registry={window.extensionContext.extensionRegistry.pages.admin.databaseHosts.container}
        >
          <SubNavigation
            baseUrl={`/admin/database-hosts/${params.id}`}
            registry={window.extensionContext.extensionRegistry.pages.admin.databaseHosts.view.subNavigation}
            registryProps={{ databaseHost }}
            items={[
              {
                name: t('pages.admin.databaseHosts.tabs.overview.title', {}),
                icon: faHouse,
                path: `/`,
                element: <DatabaseHostOverview databaseHost={databaseHost} />,
              },
              {
                name: t('common.tabs.general', {}),
                icon: faCog,
                path: `/settings`,
                element: <DatabaseHostCreateOrUpdate contextDatabaseHost={databaseHost} />,
              },
              {
                name: t('pages.admin.databaseHosts.tabs.databases.title', {}),
                icon: faDatabase,
                path: `/databases`,
                element: <AdminDatabaseHostDatabases databaseHost={databaseHost} />,
              },
            ]}
          />
        </AdminContentContainer>
      )}
    </ResourceView>
  );
}
