import {
  faCodeCommit,
  faCog,
  faComputer,
  faFolderTree,
  faMicrochip,
  faTerminal,
} from '@fortawesome/free-solid-svg-icons';
import { z } from 'zod';
import getEgg from '@/api/admin/nests/eggs/getEgg.ts';
import FormDraftScope from '@/elements/FormDraftScope.tsx';
import SubNavigation from '@/elements/navigation/SubNavigation.tsx';
import ResourceView from '@/elements/ResourceView.tsx';
import Title from '@/elements/typography/Title.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { adminNestSchema } from '@/lib/schemas/admin/nests.ts';
import AdminEggDevices from '@/pages/admin/nests/eggs/devices/AdminEggDevices.tsx';
import EggCreateOrUpdate from '@/pages/admin/nests/eggs/EggCreateOrUpdate.tsx';
import AdminEggMounts from '@/pages/admin/nests/eggs/mounts/AdminEggMounts.tsx';
import AdminEggVariables from '@/pages/admin/nests/eggs/variables/AdminEggVariables.tsx';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useRouteParams } from '@/plugins/useRouteParams.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import EggInstallationScriptContainer from './installationScript/EggInstallationScriptContainer.tsx';
import AdminEggServers from './servers/AdminEggServers.tsx';

export default function EggView({ contextNest }: { contextNest: z.infer<typeof adminNestSchema> }) {
  const params = useRouteParams<'eggId'>();
  const { t } = useTranslations();

  const resource = useResource({
    queryKey: queryKeys.admin.eggs.detail(params.eggId!),
    queryFn: () => getEgg(contextNest.uuid, params.eggId!),
  });

  return (
    <ResourceView resource={resource}>
      {(egg) => (
        <FormDraftScope key={egg.uuid} baseUrl={`/admin/nests/${contextNest.uuid}/eggs/${params.eggId}`}>
          <Title order={2}>{egg.name}</Title>

          <SubNavigation
            baseUrl={`/admin/nests/${contextNest.uuid}/eggs/${params.eggId}`}
            items={[
              {
                name: t('common.tabs.general', {}),
                icon: faCog,
                path: '/',
                element: <EggCreateOrUpdate contextNest={contextNest} contextEgg={egg} />,
              },
              {
                name: t('pages.admin.nests.tabs.eggs.page.tabs.installationScript.title', {}),
                icon: faTerminal,
                path: '/installation-script',
                element: <EggInstallationScriptContainer contextNest={contextNest} contextEgg={egg} />,
              },
              {
                name: t('pages.admin.nests.tabs.eggs.page.tabs.variables.title', {}),
                icon: faCodeCommit,
                path: `/variables`,
                element: <AdminEggVariables contextNest={contextNest} contextEgg={egg} />,
              },
              {
                name: t('pages.admin.nests.tabs.eggs.page.tabs.mounts.title', {}),
                icon: faFolderTree,
                path: `/mounts`,
                element: <AdminEggMounts contextNest={contextNest} contextEgg={egg} />,
                permission: 'eggs.mounts',
              },
              {
                name: t('pages.admin.nests.tabs.eggs.page.tabs.devices.title', {}),
                icon: faMicrochip,
                path: `/devices`,
                element: <AdminEggDevices contextNest={contextNest} contextEgg={egg} />,
                permission: 'eggs.devices',
              },
              {
                name: t('pages.admin.nests.tabs.eggs.page.tabs.servers.title', {}),
                icon: faComputer,
                path: `/servers`,
                element: <AdminEggServers contextNest={contextNest} contextEgg={egg} />,
                permission: 'servers.read',
              },
            ]}
          />
        </FormDraftScope>
      )}
    </ResourceView>
  );
}
