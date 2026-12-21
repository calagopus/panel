import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import getApiKeyByIdentifier from '@/api/me/api-keys/getApiKeyByIdentifier.ts';
import updateApiKey from '@/api/me/api-keys/updateApiKey.ts';
import Button from '@/elements/buttons/Button.tsx';
import Card from '@/elements/data-display/Card.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import ResourceView from '@/elements/ResourceView.tsx';
import Code from '@/elements/typography/Code.tsx';
import Text from '@/elements/typography/Text.tsx';
import Title from '@/elements/typography/Title.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userApiKeySchema } from '@/lib/schemas/user/apiKeys.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import ApiKeyRedirectShell, { ApiKeyRedirectDone } from './ApiKeyRedirectShell.tsx';
import { callbackUrlLabel, PERMISSION_GROUPS, resolvePermissionSets } from './redirectParams.ts';
import { RequestedPermissionGroups } from './RequestedPermissions.tsx';
import { useApiKeyRedirectParams } from './useApiKeyRedirectParams.ts';

export default function DashboardApiKeysUpdate() {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const { user } = useAuth();
  const toastAction = useToastAction();
  const navigate = useNavigate();
  const { searchParams, callbackUrl, requestedPermissions, droppedPermissions } = useApiKeyRedirectParams();

  const [loading, setLoading] = useState(false);
  const [updated, setUpdated] = useState(false);

  const keyStart = searchParams.get('key_start') ?? '';
  const replace = searchParams.get('mode') === 'replace';

  const apiKey = useResource({
    queryKey: queryKeys.user.apiKeys.detail(keyStart),
    queryFn: () => getApiKeyByIdentifier(keyStart),
    enabled: !!keyStart,
  });

  const resolve = (key: z.infer<typeof userApiKeySchema>) =>
    resolvePermissionSets(key, requestedPermissions, replace, !!user?.admin);

  const doUpdate = async (key: z.infer<typeof userApiKeySchema>) => {
    const resolved = resolve(key);

    setLoading(true);
    const result = await toastAction.safe(
      () =>
        updateApiKey(key.uuid, {
          name: key.name,
          allowedIps: key.allowedIps,
          userPermissions: resolved.userPermissions.final,
          serverPermissions: resolved.serverPermissions.final,
          adminPermissions: resolved.adminPermissions.final,
        }).then(() => true),
      { invalidate: [queryKeys.user.apiKeys.all()] },
    );
    setLoading(false);

    if (!result) return;

    if (callbackUrl) {
      window.location.replace(callbackUrl.toString());
    } else {
      addToast(t('pages.account.apiKeys.modal.updateApiKey.toast.updated', {}), 'success');
      setUpdated(true);
    }
  };

  return (
    <ApiKeyRedirectShell
      title={t('pages.account.apiKeys.update.title', {})}
      subtitle={t('pages.account.apiKeys.update.subtitle', {})}
    >
      {updated ? (
        <ApiKeyRedirectDone message={t('pages.account.apiKeys.update.keyUpdated', {})} />
      ) : (
        <ResourceView resource={apiKey}>
          {(key) => {
            const resolved = resolve(key);
            const hasAddedAdmin = resolved.adminPermissions.entries.some((entry) => entry.tone === 'added');
            const changed = PERMISSION_GROUPS.some((group) => resolved[group].changed);

            return (
              <Stack>
                {droppedPermissions.length > 0 && (
                  <Alert color='yellow' icon={faExclamationTriangle}>
                    {t('pages.account.apiKeys.create.alert.droppedPermissions', {
                      permissions: droppedPermissions.join(', '),
                    })}
                  </Alert>
                )}
                {hasAddedAdmin && (
                  <Alert color='red' icon={faExclamationTriangle}>
                    {t('pages.account.apiKeys.create.alert.adminPermissions', {}).md()}
                  </Alert>
                )}
                {replace && (
                  <Alert color='yellow' icon={faExclamationTriangle}>
                    {t('pages.account.apiKeys.update.alert.replaceMode', {}).md()}
                  </Alert>
                )}
                {callbackUrl && (
                  <Alert color='yellow' icon={faExclamationTriangle}>
                    {t('pages.account.apiKeys.update.alert.callbackUrl', { url: callbackUrlLabel(callbackUrl) }).md()}
                  </Alert>
                )}

                <Card>
                  <Title order={5} className='pb-2'>
                    {key.name}
                  </Title>
                  <Code>{key.keyStart}</Code>
                </Card>

                <RequestedPermissionGroups
                  groups={{
                    userPermissions: resolved.userPermissions.entries,
                    serverPermissions: resolved.serverPermissions.entries,
                    adminPermissions: resolved.adminPermissions.entries,
                  }}
                />
                {!changed && <Text c='dimmed'>{t('pages.account.apiKeys.update.noChanges', {})}</Text>}

                <Group>
                  <Button onClick={() => doUpdate(key)} loading={loading}>
                    {t('common.button.update', {})}
                  </Button>
                  <Button variant='default' onClick={() => navigate('/account/api-keys')}>
                    {t('common.button.cancel', {})}
                  </Button>
                </Group>
              </Stack>
            );
          }}
        </ResourceView>
      )}
    </ApiKeyRedirectShell>
  );
}
