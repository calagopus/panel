import { faBriefcase, faCog, faComputer, faFingerprint, faPeopleGroup } from '@fortawesome/free-solid-svg-icons';
import getUser from '@/api/admin/users/getUser.ts';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import FormDraftScope from '@/elements/FormDraftScope.tsx';
import SubNavigation from '@/elements/navigation/SubNavigation.tsx';
import ResourceView from '@/elements/ResourceView.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import AdminUserServers from '@/pages/admin/users/servers/AdminUserServers.tsx';
import UserCreateOrUpdate from '@/pages/admin/users/UserCreateOrUpdate.tsx';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useRouteParams } from '@/plugins/useRouteParams.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import AdminUserActivity from './activity/AdminUserActivity.tsx';
import AdminUserOAuthLinks from './oauthLinks/AdminUserOAuthLinks.tsx';
import AdminUserTeams from './teams/AdminUserTeams.tsx';

export default function UserView() {
  const params = useRouteParams<'id'>();
  const { t } = useTranslations();

  const resource = useResource({
    queryKey: queryKeys.admin.users.detail(params.id!),
    queryFn: () => getUser(params.id!),
  });

  return (
    <ResourceView resource={resource}>
      {(user) => (
        <FormDraftScope key={user.uuid} baseUrl={`/admin/users/${params.id}`}>
          <AdminContentContainer
            title={user.username}
            registry={window.extensionContext.extensionRegistry.pages.admin.users.container}
          >
            <SubNavigation
              baseUrl={`/admin/users/${params.id}`}
              registry={window.extensionContext.extensionRegistry.pages.admin.users.view.subNavigation}
              registryProps={{ user }}
              items={[
                {
                  name: t('common.tabs.general', {}),
                  icon: faCog,
                  path: `/`,
                  element: <UserCreateOrUpdate contextUser={user} />,
                },
                {
                  name: t('pages.admin.users.tabs.servers.title', {}),
                  icon: faComputer,
                  path: `/servers`,
                  element: <AdminUserServers user={user} />,
                  permission: 'servers.read',
                },
                {
                  name: t('pages.admin.users.tabs.teams.title', {}),
                  icon: faPeopleGroup,
                  path: `/teams`,
                  element: <AdminUserTeams user={user} />,
                  permission: 'teams.read',
                },
                {
                  name: t('pages.admin.users.tabs.oauthLinks.title', {}),
                  icon: faFingerprint,
                  path: `/oauth-links`,
                  element: <AdminUserOAuthLinks user={user} />,
                  permission: 'users.oauth-links',
                },
                {
                  name: t('pages.admin.users.tabs.activity.title', {}),
                  icon: faBriefcase,
                  path: `/activity`,
                  element: <AdminUserActivity user={user} />,
                  permission: 'users.activity',
                },
              ]}
            />
          </AdminContentContainer>
        </FormDraftScope>
      )}
    </ResourceView>
  );
}
