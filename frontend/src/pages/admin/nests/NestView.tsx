import { faCog, faEgg } from '@fortawesome/free-solid-svg-icons';
import getNest from '@/api/admin/nests/getNest.ts';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import SubNavigation from '@/elements/navigation/SubNavigation.tsx';
import ResourceView from '@/elements/ResourceView.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useRouteParams } from '@/plugins/useRouteParams.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import AdminEggs from './eggs/AdminEggs.tsx';
import NestCreateOrUpdate from './NestCreateOrUpdate.tsx';

export default function NestView() {
  const params = useRouteParams<'nestId'>();
  const { t } = useTranslations();

  const resource = useResource({
    queryKey: queryKeys.admin.nests.detail(params.nestId!),
    queryFn: () => getNest(params.nestId!),
  });

  return (
    <ResourceView resource={resource}>
      {(nest) => (
        <AdminContentContainer title={nest.name}>
          <SubNavigation
            baseUrl={`/admin/nests/${params.nestId}`}
            items={[
              {
                name: t('common.tabs.general', {}),
                icon: faCog,
                path: '/',
                element: <NestCreateOrUpdate contextNest={nest} />,
              },
              {
                name: t('pages.admin.nests.tabs.eggs.title', {}),
                icon: faEgg,
                path: '/eggs/*',
                element: <AdminEggs contextNest={nest} />,
                permission: 'eggs.read',
              },
            ]}
          />
        </AdminContentContainer>
      )}
    </ResourceView>
  );
}
