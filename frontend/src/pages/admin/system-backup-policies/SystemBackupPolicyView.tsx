import {
  faArchive,
  faClockRotateLeft,
  faCog,
  faDatabase,
  faDesktop,
  faEarthAmerica,
  faServer,
} from '@fortawesome/free-solid-svg-icons';
import getSystemBackupPolicy from '@/api/admin/system-backup-policies/getSystemBackupPolicy.ts';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import SubNavigation from '@/elements/navigation/SubNavigation.tsx';
import ResourceView from '@/elements/ResourceView.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import AdminSystemBackupPolicyBackups from '@/pages/admin/system-backup-policies/backups/AdminSystemBackupPolicyBackups.tsx';
import AdminSystemBackupPolicyDatabaseAgentHosts from '@/pages/admin/system-backup-policies/database-agent-hosts/AdminSystemBackupPolicyDatabaseAgentHosts.tsx';
import AdminSystemBackupPolicyLocations from '@/pages/admin/system-backup-policies/locations/AdminSystemBackupPolicyLocations.tsx';
import AdminSystemBackupPolicyNodes from '@/pages/admin/system-backup-policies/nodes/AdminSystemBackupPolicyNodes.tsx';
import AdminSystemBackupPolicyRuns from '@/pages/admin/system-backup-policies/runs/AdminSystemBackupPolicyRuns.tsx';
import AdminSystemBackupPolicyServers from '@/pages/admin/system-backup-policies/servers/AdminSystemBackupPolicyServers.tsx';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useRouteParams } from '@/plugins/useRouteParams.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import SystemBackupPolicyCreateOrUpdate from './SystemBackupPolicyCreateOrUpdate.tsx';

export default function SystemBackupPolicyView() {
  const { t } = useTranslations();
  const params = useRouteParams<'id'>();

  const resource = useResource({
    queryKey: queryKeys.admin.systemBackupPolicies.detail(params.id!),
    queryFn: () => getSystemBackupPolicy(params.id!),
  });

  return (
    <ResourceView resource={resource}>
      {(systemBackupPolicy) => (
        <AdminContentContainer
          title={systemBackupPolicy.name}
          registry={window.extensionContext.extensionRegistry.pages.admin.systemBackupPolicies.container}
        >
          <SubNavigation
            baseUrl={`/admin/system-backup-policies/${params.id}`}
            registry={window.extensionContext.extensionRegistry.pages.admin.systemBackupPolicies.view.subNavigation}
            registryProps={{ systemBackupPolicy }}
            items={[
              {
                name: t('common.tabs.general', {}),
                icon: faCog,
                path: `/`,
                element: <SystemBackupPolicyCreateOrUpdate contextSystemBackupPolicy={systemBackupPolicy} />,
              },
              {
                name: t('pages.admin.systemBackupPolicies.tabs.runs.title', {}),
                icon: faClockRotateLeft,
                path: `/runs`,
                element: <AdminSystemBackupPolicyRuns systemBackupPolicy={systemBackupPolicy} />,
              },
              {
                name: t('pages.admin.systemBackupPolicies.tabs.backups.title', {}),
                icon: faArchive,
                path: `/backups`,
                permission: 'system-backup-policies.backups',
                element: <AdminSystemBackupPolicyBackups systemBackupPolicy={systemBackupPolicy} />,
              },
              {
                name: t('pages.admin.systemBackupPolicies.tabs.locations.title', {}),
                icon: faEarthAmerica,
                path: `/locations`,
                permission: 'locations.read',
                element: <AdminSystemBackupPolicyLocations systemBackupPolicy={systemBackupPolicy} />,
              },
              ...(systemBackupPolicy.kind === 'server'
                ? [
                    {
                      name: t('pages.admin.systemBackupPolicies.tabs.nodes.title', {}),
                      icon: faServer,
                      path: `/nodes`,
                      permission: 'nodes.read',
                      element: <AdminSystemBackupPolicyNodes systemBackupPolicy={systemBackupPolicy} />,
                    },
                  ]
                : [
                    {
                      name: t('pages.admin.systemBackupPolicies.tabs.databaseAgentHosts.title', {}),
                      icon: faDatabase,
                      path: `/database-agent-hosts`,
                      permission: 'database-agent-hosts.read',
                      element: <AdminSystemBackupPolicyDatabaseAgentHosts systemBackupPolicy={systemBackupPolicy} />,
                    },
                  ]),
              {
                name: t('pages.admin.systemBackupPolicies.tabs.servers.title', {}),
                icon: faDesktop,
                path: `/servers`,
                permission: 'servers.read',
                element: <AdminSystemBackupPolicyServers systemBackupPolicy={systemBackupPolicy} />,
              },
            ]}
          />
        </AdminContentContainer>
      )}
    </ResourceView>
  );
}
