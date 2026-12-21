import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import createApiKey from '@/api/me/api-keys/createApiKey.ts';
import getApiKeys from '@/api/me/api-keys/getApiKeys.ts';
import Button from '@/elements/buttons/Button.tsx';
import CopyOnClick from '@/elements/CopyOnClick.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Code from '@/elements/typography/Code.tsx';
import Text from '@/elements/typography/Text.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userApiKeySchema } from '@/lib/schemas/user/apiKeys.ts';
import { useAsyncForm } from '@/plugins/form/useAsyncForm.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useAccountLimit } from '@/plugins/useAccountLimit.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import ApiKeyRedirectShell, { ApiKeyRedirectDone } from './ApiKeyRedirectShell.tsx';
import { callbackUrlLabel, PERMISSION_GROUPS } from './redirectParams.ts';
import { RequestedPermissionGroups } from './RequestedPermissions.tsx';
import { useApiKeyRedirectParams } from './useApiKeyRedirectParams.ts';

const nameSchema = userApiKeySchema.pick({ name: true });

export default function DashboardApiKeysCreate() {
  const { t, tItem } = useTranslations();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const { searchParams, callbackUrl, requestedPermissions, droppedPermissions } = useApiKeyRedirectParams();

  const [createdKey, setCreatedKey] = useState<string | null>(null);

  const { data: existingKeys } = useResource({
    queryKey: [...queryKeys.user.apiKeys.all(), 'count'],
    queryFn: () => getApiKeys(1, undefined, 1),
    silent: true,
  });
  const limit = useAccountLimit({ setting: 'maxApiKeyCount', total: existingKeys?.total, itemKey: 'apiKey' });

  const { form, handleSubmit, loading } = useAsyncForm<{ name: string }>({
    initialValues: { name: searchParams.get('name') ?? '' },
    schema: nameSchema,
    onSubmit: async ({ name }) => {
      const key = await createApiKey({
        name,
        allowedIps: [],
        enabled: true,
        ...requestedPermissions,
        unrestrictedAdmin: false,
        expires: null,
      });

      if (callbackUrl) {
        const url = new URL(callbackUrl);
        url.searchParams.set('key', key.key);
        window.location.replace(url.toString());
      } else {
        addToast(t('pages.account.apiKeys.modal.createApiKey.toast.created', {}), 'success');
        setCreatedKey(key.key);
      }
    },
  });

  const requestsNothing = PERMISSION_GROUPS.every((group) => requestedPermissions[group].length === 0);

  return (
    <ApiKeyRedirectShell
      title={t('pages.account.apiKeys.create.title', {})}
      subtitle={t('pages.account.apiKeys.create.subtitle', {})}
    >
      {createdKey ? (
        <ApiKeyRedirectDone message={t('pages.account.apiKeys.create.keyCreated', {})}>
          <CopyOnClick content={createdKey}>
            <Code>{createdKey}</Code>
          </CopyOnClick>
        </ApiKeyRedirectDone>
      ) : (
        <form onSubmit={handleSubmit}>
          <Stack>
            {limit.atLimit && (
              <Alert color='red' icon={faExclamationTriangle}>
                {t('pages.account.apiKeys.create.alert.limitReached', { items: tItem('apiKey', limit.max) }).md()}
              </Alert>
            )}
            {droppedPermissions.length > 0 && (
              <Alert color='yellow' icon={faExclamationTriangle}>
                {t('pages.account.apiKeys.create.alert.droppedPermissions', {
                  permissions: droppedPermissions.join(', '),
                })}
              </Alert>
            )}
            {requestedPermissions.adminPermissions.length > 0 && (
              <Alert color='red' icon={faExclamationTriangle}>
                {t('pages.account.apiKeys.create.alert.adminPermissions', {}).md()}
              </Alert>
            )}
            {callbackUrl && (
              <Alert color='yellow' icon={faExclamationTriangle}>
                {t('pages.account.apiKeys.create.alert.callbackUrl', { url: callbackUrlLabel(callbackUrl) }).md()}
              </Alert>
            )}

            <TextInput withAsterisk label={t('common.form.name', {})} {...form.getInputProps('name')} />

            <RequestedPermissionGroups groups={requestedPermissions} />
            {requestsNothing && <Text c='dimmed'>{t('pages.account.apiKeys.create.noPermissions', {})}</Text>}

            <Group>
              <Button type='submit' disabled={!form.isValid() || limit.atLimit} loading={loading}>
                {t('common.button.create', {})}
              </Button>
              <Button variant='default' onClick={() => navigate('/account/api-keys')}>
                {t('common.button.cancel', {})}
              </Button>
            </Group>
          </Stack>
        </form>
      )}
    </ApiKeyRedirectShell>
  );
}
