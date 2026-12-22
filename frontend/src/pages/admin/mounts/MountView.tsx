import { faCog, faComputer, faEgg, faServer } from '@fortawesome/free-solid-svg-icons';
import getMount from '@/api/admin/mounts/getMount.ts';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import SubNavigation from '@/elements/navigation/SubNavigation.tsx';
import ResourceView from '@/elements/ResourceView.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useRouteParams } from '@/plugins/useRouteParams.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import AdminMountEggs from './eggs/AdminMountEggs.tsx';
import MountCreateOrUpdate from './MountCreateOrUpdate.tsx';
import AdminMountNodes from './nodes/AdminMountNodes.tsx';
import AdminMountServers from './servers/AdminMountServers.tsx';

export default function MountView() {
  const { t } = useTranslations();
  const params = useRouteParams<'id'>();

  const resource = useResource({
    queryKey: queryKeys.admin.mounts.detail(params.id!),
    queryFn: () => getMount(params.id!),
  });

  return (
    <ResourceView resource={resource}>
      {(mount) => (
        <AdminContentContainer
          title={mount.name}
          registry={window.extensionContext.extensionRegistry.pages.admin.mounts.container}
        >
          <SubNavigation
            baseUrl={`/admin/mounts/${params.id}`}
            registry={window.extensionContext.extensionRegistry.pages.admin.mounts.view.subNavigation}
            registryProps={{ mount }}
            items={[
              {
                name: t('common.tabs.general', {}),
                icon: faCog,
                path: `/`,
                element: <MountCreateOrUpdate contextMount={mount} />,
              },
              {
                name: t('pages.admin.mounts.tabs.eggs.title', {}),
                icon: faEgg,
                path: `/eggs`,
                element: <AdminMountEggs mount={mount} />,
                permission: 'eggs.read',
              },
              {
                name: t('pages.admin.mounts.tabs.nodes.title', {}),
                icon: faServer,
                path: `/nodes`,
                element: <AdminMountNodes mount={mount} />,
                permission: 'nodes.read',
              },
              {
                name: t('pages.admin.mounts.tabs.servers.title', {}),
                icon: faComputer,
                path: `/servers`,
                element: <AdminMountServers mount={mount} />,
                permission: 'servers.read',
              },
            ]}
          />
        </AdminContentContainer>
      )}
    </ResourceView>
  );
}
