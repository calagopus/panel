import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { ModalProps, useModalsStack } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import createAdminApiKey from '@/api/admin/admin-api-keys/createAdminApiKey.ts';
import updateAdminApiKey from '@/api/admin/admin-api-keys/updateAdminApiKey.ts';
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
import { adminApiKeySchema, adminApiKeyUpdateSchema } from '@/lib/schemas/admin/adminApiKeys.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useAvailablePermissions } from '@/plugins/useAvailablePermissions.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import AdminApiKeyTokenModal from './AdminApiKeyTokenModal.tsx';

type AdminApiKeyFormValues = z.infer<typeof adminApiKeyUpdateSchema>;

const emptyFormValues: AdminApiKeyFormValues = {
  name: '',
  allowedIps: [],
  enabled: true,
  adminPermissions: [],
  serverPermissions: [],
  unrestrictedAdmin: false,
  expires: null,
};

const toFormValues = (adminApiKey: z.infer<typeof adminApiKeySchema>): AdminApiKeyFormValues => ({
  name: adminApiKey.name,
  allowedIps: adminApiKey.allowedIps,
  enabled: adminApiKey.enabled,
  adminPermissions: adminApiKey.adminPermissions,
  serverPermissions: adminApiKey.serverPermissions,
  unrestrictedAdmin: adminApiKey.unrestrictedAdmin,
  expires: adminApiKey.expires ? new Date(adminApiKey.expires) : null,
});

type Props = ModalProps & {
  contextAdminApiKey?: z.infer<typeof adminApiKeySchema>;
};

export default function AdminApiKeyCreateOrUpdateModal({ contextAdminApiKey, ...props }: Props) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const { availablePermissions } = useAvailablePermissions();
  const { user } = useAuth();
  const stack = useModalsStack(['form', 'enableUnrestrictedAdmin', 'token']);
  const [createdToken, setCreatedToken] = useState<string | null>(null);

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<AdminApiKeyFormValues>({
    initialValues: emptyFormValues,
    schema: adminApiKeyUpdateSchema,
    opened: props.opened,
    hydrate: () => (contextAdminApiKey ? toFormValues(contextAdminApiKey) : undefined),
    onClose: props.onClose,
    closeOnSuccess: !!contextAdminApiKey,
    onSubmit: async (values) => {
      if (contextAdminApiKey) {
        await updateAdminApiKey(contextAdminApiKey.uuid, values);
        addToast(t('pages.admin.adminApiKeys.modal.updateAdminApiKey.toast.updated', {}), 'success');
      } else {
        const key = await createAdminApiKey(values);
        addToast(t('pages.admin.adminApiKeys.modal.createAdminApiKey.toast.created', {}), 'success');
        setCreatedToken(key.key);
        stack.open('token');
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.admin.adminApiKeys.all() });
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
          contextAdminApiKey
            ? t('pages.admin.adminApiKeys.modal.updateAdminApiKey.title', {})
            : t('pages.admin.adminApiKeys.modal.createAdminApiKey.title', {})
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
          {form.values.unrestrictedAdmin && (
            <Alert color='red' icon={faExclamationTriangle}>
              {t('pages.admin.adminApiKeys.alert.unrestrictedAdmin', {}).md()}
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

          <PermissionSelector
            label={t('pages.account.apiKeys.form.adminPermissions', {})}
            permissionsMapType='adminPermissions'
            permissions={availablePermissions.adminPermissions}
            grantablePermissions={user!.admin ? undefined : (user!.role?.adminPermissions ?? [])}
            selectedPermissions={form.values.adminPermissions}
            setSelectedPermissions={(permissions) => form.setFieldValue('adminPermissions', permissions)}
          />

          <PermissionSelector
            label={t('pages.account.apiKeys.form.serverPermissions', {})}
            permissionsMapType='serverPermissions'
            permissions={availablePermissions.serverPermissions}
            grantablePermissions={user!.admin ? undefined : (user!.role?.serverPermissions ?? [])}
            selectedPermissions={form.values.serverPermissions}
            setSelectedPermissions={(permissions) => form.setFieldValue('serverPermissions', permissions)}
          />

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
          {t('pages.admin.adminApiKeys.alert.unrestrictedAdmin', {}).md()}
        </Alert>
      </ConfirmationModal>

      <AdminApiKeyTokenModal {...stack.register('token')} token={createdToken} onClose={handleClose} />
    </Modal.Stack>
  );
}
