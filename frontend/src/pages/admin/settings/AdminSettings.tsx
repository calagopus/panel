import {
  faAt,
  faBan,
  faCircleUp,
  faCode,
  faDatabase,
  faEnvelopesBulk,
  faLayerGroup,
  faRobot,
  faServer,
  faShareNodes,
  faToolbox,
  faUser,
  faUserCheck,
} from '@fortawesome/free-solid-svg-icons';
import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import getSettings from '@/api/admin/settings/getSettings.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import ErrorState from '@/elements/feedback/ErrorState.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import FormDraftScope from '@/elements/FormDraftScope.tsx';
import SubNavigation from '@/elements/navigation/SubNavigation.tsx';
import EmailTemplatesContainer from '@/pages/admin/settings/emailTemplates/EmailTemplatesContainer.tsx';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { trackActivity } from '@/stores/activity.ts';
import { useAdminStore } from '@/stores/admin.tsx';
import ActivityContainer from './activity/ActivityContainer.tsx';
import ApiDocsContainer from './apiDocs/ApiDocsContainer.tsx';
import ApplicationContainer from './application/ApplicationContainer.tsx';
import CaptchaContainer from './captcha/CaptchaContainer.tsx';
import EmailContainer from './email/EmailContainer.tsx';
import MetadataContainer from './metadata/MetadataContainer.tsx';
import RatelimitsContainer from './ratelimits/RatelimitsContainer.tsx';
import ServerContainer from './server/ServerContainer.tsx';
import StorageContainer from './storage/StorageContainer.tsx';
import UpdatesContainer from './updates/UpdatesContainer.tsx';
import UserContainer from './user/UserContainer.tsx';
import WebauthnContainer from './webauthn/WebauthnContainer.tsx';

export default function AdminSettings() {
  const { t } = useTranslations();
  const location = useLocation();
  const setSettings = useAdminStore((state) => state.setSettings);
  const canReadSettings = useAdminCan('settings.read');

  const [loading, setLoading] = useState(canReadSettings);
  const [error, setError] = useState<string | null>(null);

  const loadSettings = () => {
    setLoading(true);

    trackActivity(getSettings())
      .then((settings) => {
        setSettings(settings);
        setError(null);
      })
      .catch((msg) => setError(httpErrorToHuman(msg)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (canReadSettings) loadSettings();
  }, []);

  if (error !== null) {
    return (
      <AdminContentContainer title={t('pages.admin.settings.title', {})}>
        <ErrorState error={error} onRetry={loadSettings} retrying={loading} />
      </AdminContentContainer>
    );
  }

  if (loading) {
    return <Spinner.Centered />;
  }

  if (!canReadSettings && /^\/admin\/settings\/*$/.test(location.pathname)) {
    return <Navigate to='/admin/settings/mail-templates' replace />;
  }

  return (
    <AdminContentContainer title={t('pages.admin.settings.title', {})}>
      <FormDraftScope baseUrl='/admin/settings'>
        <SubNavigation
          baseUrl='/admin/settings'
          items={[
            {
              name: t('pages.admin.settings.tabs.application.title', {}),
              icon: faLayerGroup,
              path: '/',
              element: <ApplicationContainer />,
              permission: 'settings.read',
            },
            {
              name: t('pages.admin.settings.tabs.metadata.title', {}),
              icon: faShareNodes,
              path: '/metadata',
              element: <MetadataContainer />,
              permission: 'settings.read',
            },
            {
              name: t('pages.admin.settings.tabs.storage.title', {}),
              icon: faDatabase,
              path: '/storage',
              element: <StorageContainer />,
              permission: 'settings.read',
            },
            {
              name: t('pages.admin.settings.tabs.mail.title', {}),
              icon: faAt,
              path: '/mail',
              element: <EmailContainer />,
              permission: 'settings.read',
            },
            {
              name: t('pages.admin.settings.tabs.mailTemplates.title', {}),
              icon: faEnvelopesBulk,
              path: '/mail-templates',
              element: <EmailTemplatesContainer />,
              permission: 'email-templates.read',
            },
            {
              name: t('pages.admin.settings.tabs.captcha.title', {}),
              icon: faRobot,
              path: '/captcha',
              element: <CaptchaContainer />,
              permission: 'settings.read',
            },
            {
              name: t('pages.admin.settings.tabs.webauthn.title', {}),
              icon: faUserCheck,
              path: '/webauthn',
              element: <WebauthnContainer />,
              permission: 'settings.read',
            },
            {
              name: t('pages.admin.settings.tabs.server.title', {}),
              icon: faServer,
              path: '/server',
              element: <ServerContainer />,
              permission: 'settings.read',
            },
            {
              name: t('pages.admin.settings.tabs.user.title', {}),
              icon: faUser,
              path: '/user',
              element: <UserContainer />,
              permission: 'settings.read',
            },
            {
              name: t('pages.admin.settings.tabs.activity.title', {}),
              icon: faToolbox,
              path: '/activity',
              element: <ActivityContainer />,
              permission: 'settings.read',
            },
            {
              name: t('pages.admin.settings.tabs.ratelimits.title', {}),
              icon: faBan,
              path: '/ratelimits',
              element: <RatelimitsContainer />,
              permission: 'settings.read',
            },
            {
              name: t('pages.admin.settings.tabs.apiDocs.title', {}),
              icon: faCode,
              path: '/api-docs',
              element: <ApiDocsContainer />,
              permission: 'settings.read',
            },
            {
              name: t('pages.admin.settings.tabs.updates.title', {}),
              icon: faCircleUp,
              path: '/updates',
              element: <UpdatesContainer />,
              permission: 'settings.read',
            },
          ]}
        />
      </FormDraftScope>
    </AdminContentContainer>
  );
}
