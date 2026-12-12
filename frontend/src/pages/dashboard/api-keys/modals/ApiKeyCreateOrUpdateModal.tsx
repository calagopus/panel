import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { ModalProps, useModalsStack } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import createApiKey from '@/api/me/api-keys/createApiKey.ts';
import updateApiKey from '@/api/me/api-keys/updateApiKey.ts';
import Alert from '@/elements/feedback/Alert.tsx';
import DateTimePicker from '@/elements/input/DateTimePicker.tsx';
import Switch from '@/elements/input/Switch.tsx';
import TagsInput from '@/elements/input/TagsInput.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { Modal } from '@/elements/modals/Modal.tsx';
import PermissionSelector from '@/elements/PermissionSelector.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userApiKeySchema, userApiKeyUpdateSchema } from '@/lib/schemas/user/apiKeys.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useAvailablePermissions } from '@/plugins/useAvailablePermissions.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { PERMISSION_GROUPS, permissionGroupLabel } from '../redirectParams.ts';
import ApiKeyTokenModal from './ApiKeyTokenModal.tsx';

type ApiKeyFormValues = z.infer<typeof userApiKeyUpdateSchema>;

const emptyFormValues: ApiKeyFormValues = {
  name: '',
  allowedIps: [],
  enabled: true,
  userPermissions: [],
  serverPermissions: [],
  adminPermissions: [],
  unrestrictedAdmin: false,
  expires: null,
};

const toFormValues = (apiKey: z.infer<typeof userApiKeySchema>): ApiKeyFormValues => ({
  name: apiKey.name,
  allowedIps: apiKey.allowedIps,
  enabled: apiKey.enabled,
  userPermissions: apiKey.userPermissions,
  serverPermissions: apiKey.serverPermissions,
  adminPermissions: apiKey.adminPermissions,
  unrestrictedAdmin: apiKey.unrestrictedAdmin,
  expires: apiKey.expires ? new Date(apiKey.expires) : null,
});

type Props = ModalProps & {
  contextApiKey?: z.infer<typeof userApiKeySchema>;
};

export default function ApiKeyCreateOrUpdateModal({ contextApiKey, ...props }: Props) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const { availablePermissions } = useAvailablePermissions();
  const { user } = useAuth();
  const stack = useModalsStack(['form', 'enableUnrestrictedAdmin', 'token']);
  const [createdToken, setCreatedToken] = useState<string | null>(null);

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<ApiKeyFormValues>({
    initialValues: emptyFormValues,
    schema: userApiKeyUpdateSchema,
    opened: props.opened,
    hydrate: () => (contextApiKey ? toFormValues(contextApiKey) : undefined),
    onClose: props.onClose,
    closeOnSuccess: !!contextApiKey,
    onSubmit: async (values) => {
      if (contextApiKey) {
        await updateApiKey(contextApiKey.uuid, values);
        addToast(t('pages.account.apiKeys.modal.updateApiKey.toast.updated', {}), 'success');
      } else {
        const key = await createApiKey(values);
        addToast(t('pages.account.apiKeys.modal.createApiKey.toast.created', {}), 'success');
        setCreatedToken(key.key);
        stack.open('token');
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.user.apiKeys.all() });
    },
  });

  useEffect(() => {
    if (props.opened) {
      stack.open('form');
    } else {
      stack.closeAll();
      setCreatedToken(null);
    }
  }, [props.opened]);

  return (
    <Modal.Stack>
      <FormModal
        title={
          contextApiKey
            ? t('pages.account.apiKeys.modal.updateApiKey.title', {})
            : t('pages.account.apiKeys.modal.createApiKey.title', {})
        }
        isDirty={isDirty}
        loading={loading}
        size='95%'
        {...props}
        {...stack.register('form')}
        onClose={handleClose}
        onSubmit={handleSubmit}
      >
        <Stack>
          {user!.admin && form.values.unrestrictedAdmin && (
            <Alert color='red' icon={faExclamationTriangle}>
              {t('pages.account.apiKeys.alert.unrestrictedAdmin', {}).md()}
            </Alert>
          )}

          <Group grow>
            <TextInput withAsterisk label={t('common.form.name', {})} {...form.getInputProps('name')} />

            <DateTimePicker
              label={t('pages.account.apiKeys.table.columns.expires', {})}
              clearable
              value={form.values.expires}
              onChange={(value) => form.setFieldValue('expires', value ? new Date(value) : null)}
            />
          </Group>

          <Group grow>
            <Switch
              label={t('common.form.enabled', {})}
              name='enabled'
              {...form.getInputProps('enabled', { type: 'checkbox' })}
            />
            {user!.admin && (
              <Switch
                label={t('pages.account.apiKeys.form.unrestrictedAdmin', {})}
                description={t('pages.account.apiKeys.form.unrestrictedAdminDescription', {})}
                name='unrestrictedAdmin'
                checked={form.values.unrestrictedAdmin}
                onChange={(e) =>
                  e.currentTarget.checked
                    ? stack.open('enableUnrestrictedAdmin')
                    : form.setFieldValue('unrestrictedAdmin', false)
                }
              />
            )}
          </Group>

          <TagsInput
            label={t('pages.account.apiKeys.form.allowedIps', {})}
            placeholder='e.g. 192.168.1.1, 2001:db8::1'
            {...form.getInputProps('allowedIps')}
          />

          {PERMISSION_GROUPS.filter((group) => group !== 'adminPermissions' || user!.admin).map((group) => (
            <PermissionSelector
              key={group}
              label={permissionGroupLabel(group)}
              permissionsMapType={group}
              permissions={availablePermissions[group]}
              selectedPermissions={form.values[group]}
              setSelectedPermissions={(permissions) => form.setFieldValue(group, permissions)}
            />
          ))}

          <FormModalFooter
            submitLabel={t('common.button.save', {})}
            loading={loading}
            disabled={!form.isValid()}
            onClose={handleClose}
          />
        </Stack>
      </FormModal>

      <ConfirmationModal
        {...stack.register('enableUnrestrictedAdmin')}
        title={t('pages.account.apiKeys.modal.enableUnrestrictedAdmin.title', {})}
        confirm={t('common.button.enable', {})}
        onConfirmed={() => {
          form.setFieldValue('unrestrictedAdmin', true);
          stack.close('enableUnrestrictedAdmin');
        }}
      >
        {t('pages.account.apiKeys.modal.enableUnrestrictedAdmin.content', {}).md()}
        <Alert color='red' mt='md' icon={faExclamationTriangle}>
          {t('pages.account.apiKeys.alert.unrestrictedAdmin', {}).md()}
        </Alert>
      </ConfirmationModal>

      <ApiKeyTokenModal {...stack.register('token')} token={createdToken} onClose={handleClose} />
    </Modal.Stack>
  );
}
