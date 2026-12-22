import { faArchive, faCog, faDatabase, faHouse, faInfoCircle, faPenRuler } from '@fortawesome/free-solid-svg-icons';
import getDatabaseAgentHost from '@/api/admin/database-agent-hosts/getDatabaseAgentHost.ts';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import SubNavigation from '@/elements/navigation/SubNavigation.tsx';
import ResourceView from '@/elements/ResourceView.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useRouteParams } from '@/plugins/useRouteParams.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import AdminDatabaseAgentHostBackups from './backups/AdminDatabaseAgentHostBackups.tsx';
import AdminDatabaseAgentHostConfiguration from './configuration/AdminDatabaseAgentHostConfiguration.tsx';
import DatabaseAgentHostCreateOrUpdate from './DatabaseAgentHostCreateOrUpdate.tsx';
import AdminDatabaseAgentHostInstances from './instances/AdminDatabaseAgentHostInstances.tsx';
import DatabaseAgentHostOverview from './overview/DatabaseAgentHostOverview.tsx';
import AdminDatabaseAgentHostStatistics from './statistics/AdminDatabaseAgentHostStatistics.tsx';

export default function DatabaseAgentHostView() {
  const { t } = useTranslations();
  const params = useRouteParams<'id'>();

  const resource = useResource({
    queryKey: queryKeys.admin.databaseAgentHosts.detail(params.id!),
    queryFn: () => getDatabaseAgentHost(params.id!),
  });

  return (
    <ResourceView resource={resource}>
      {(databaseAgentHost) => (
        <AdminContentContainer
          title={databaseAgentHost.name}
          registry={window.extensionContext.extensionRegistry.pages.admin.databaseAgentHosts.container}
        >
          <SubNavigation
            baseUrl={`/admin/database-agent-hosts/${params.id}`}
            registry={window.extensionContext.extensionRegistry.pages.admin.databaseAgentHosts.view.subNavigation}
            registryProps={{ databaseAgentHost }}
            items={[
              {
                name: t('pages.admin.databaseAgentHosts.tabs.overview.title', {}),
                icon: faHouse,
                path: `/`,
                element: <DatabaseAgentHostOverview databaseAgentHost={databaseAgentHost} />,
              },
              {
                name: t('common.tabs.general', {}),
                icon: faCog,
                path: `/settings`,
                element: <DatabaseAgentHostCreateOrUpdate contextDatabaseAgentHost={databaseAgentHost} />,
              },
              {
                name: t('pages.admin.databaseAgentHosts.tabs.configuration.title', {}),
                icon: faPenRuler,
                path: `/configuration`,
                element: <AdminDatabaseAgentHostConfiguration databaseAgentHost={databaseAgentHost} />,
              },
              {
                name: t('pages.admin.databaseAgentHosts.tabs.instances.title', {}),
                icon: faDatabase,
                path: `/instances`,
                element: <AdminDatabaseAgentHostInstances databaseAgentHost={databaseAgentHost} />,
              },
              {
                name: t('pages.admin.databaseAgentHosts.tabs.backups.title', {}),
                icon: faArchive,
                path: `/backups`,
                permission: 'database-agent-hosts.backups',
                element: <AdminDatabaseAgentHostBackups databaseAgentHost={databaseAgentHost} />,
              },
              {
                name: t('pages.admin.databaseAgentHosts.tabs.statistics.title', {}),
                icon: faInfoCircle,
                path: `/statistics`,
                element: <AdminDatabaseAgentHostStatistics databaseAgentHost={databaseAgentHost} />,
              },
            ]}
          />
        </AdminContentContainer>
      )}
    </ResourceView>
  );
}
