import { ModalProps } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { z } from 'zod';
import { httpErrorToHuman } from '@/api/axios.ts';
import createSecurityKey from '@/api/me/security-keys/createSecurityKey.ts';
import deleteSecurityKey from '@/api/me/security-keys/deleteSecurityKey.ts';
import postSecurityKeyChallenge from '@/api/me/security-keys/postSecurityKeyChallenge.ts';
import ReauthFields from '@/elements/input/ReauthFields.tsx';
import Switch from '@/elements/input/Switch.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { reauthPassword } from '@/lib/auth/reauth.ts';
import { withTwoFactorMethod } from '@/lib/auth/twoFactor.ts';
import { webauthnErrorMessage } from '@/lib/auth/webauthn.ts';
import { ignorePasswordManagerProps } from '@/lib/passwordManager.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { reauthPasswordSchema } from '@/lib/schemas/dashboard.ts';
import { userSecurityKeyCreateSchema } from '@/lib/schemas/user/securityKeys.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';

export default function SecurityKeyCreateModal(props: ModalProps) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const { user, setUser } = useAuth();
  const settings = useGlobalStore((state) => state.settings);

  const allowDiscoverable = settings.webauthn?.allowDiscoverable !== false;

  const createCredential = async (keyUuid: string, options: CredentialCreationOptions) => {
    try {
      return await window.navigator.credentials.create(options);
    } catch (error) {
      console.error(error);

      addToast(
        (error instanceof DOMException ? webauthnErrorMessage(error) : null) ??
          t('pages.account.securityKeys.modal.createSecurityKey.toast.aborted', {}),
        'error',
      );
      deleteSecurityKey(keyUuid).catch(() => null);
      return null;
    }
  };

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<
    z.infer<typeof userSecurityKeyCreateSchema>
  >({
    initialValues: {
      name: '',
      allowUsernamelessLogin: allowDiscoverable,
      password: '',
    },
    validate: zod4Resolver(userSecurityKeyCreateSchema.extend({ password: reauthPasswordSchema(user?.hasPassword) })),
    onClose: props.onClose,
    onSubmit: async (values) => {
      const [key, options] = await createSecurityKey({ ...values, password: reauthPassword(user, values.password) });

      const credential = await createCredential(key.uuid, options);
      if (!credential) return;

      try {
        await postSecurityKeyChallenge(key.uuid, credential as PublicKeyCredential);
        addToast(t('pages.account.securityKeys.modal.createSecurityKey.toast.created', {}), 'success');

        setUser(withTwoFactorMethod(user!, settings.app.twoFactorAcceptedMethods, 'security_key', true));
        queryClient.invalidateQueries({ queryKey: queryKeys.user.securityKeys.all() });
      } catch (error) {
        console.error(error);
        addToast(httpErrorToHuman(error), 'error');
        deleteSecurityKey(key.uuid).catch(() => null);
      }
    },
  });

  return (
    <FormModal
      title={t('pages.account.securityKeys.modal.createSecurityKey.title', {})}
      isDirty={isDirty}
      loading={loading}
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack>
        <TextInput
          withAsterisk
          label={t('common.form.name', {})}
          {...ignorePasswordManagerProps}
          {...form.getInputProps('name')}
        />

        {allowDiscoverable && (
          <Switch
            label={t('pages.account.securityKeys.modal.createSecurityKey.allowUsernamelessLogin', {})}
            description={t('pages.account.securityKeys.modal.createSecurityKey.allowUsernamelessLoginDescription', {})}
            name='allowUsernamelessLogin'
            {...form.getInputProps('allowUsernamelessLogin', { type: 'checkbox' })}
          />
        )}

        <ReauthFields inputProps={form.getInputProps('password')} />

        <FormModalFooter
          submitLabel={t('common.button.create', {})}
          loading={loading}
          disabled={!form.isValid()}
          onClose={handleClose}
        />
      </Stack>
    </FormModal>
  );
}
