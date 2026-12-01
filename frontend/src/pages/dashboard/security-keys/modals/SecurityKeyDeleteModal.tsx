import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { ModalProps } from '@mantine/core';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { z } from 'zod';
import deleteSecurityKey from '@/api/me/security-keys/deleteSecurityKey.ts';
import Alert from '@/elements/feedback/Alert.tsx';
import ReauthFields from '@/elements/input/ReauthFields.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import Text from '@/elements/typography/Text.tsx';
import { reauthPassword } from '@/lib/auth/reauth.ts';
import { withTwoFactorMethod } from '@/lib/auth/twoFactor.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { reauthPasswordSchema } from '@/lib/schemas/dashboard.ts';
import { userSecurityKeyDeleteSchema, userSecurityKeySchema } from '@/lib/schemas/user/securityKeys.ts';
import { useTwoFactorRequirement } from '@/plugins/auth/useTwoFactorRequirement.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';

type Props = ModalProps & {
  securityKey: z.infer<typeof userSecurityKeySchema>;
  total: number;
};

export default function SecurityKeyDeleteModal({ securityKey, total, ...props }: Props) {
  const { t } = useTranslations();
  const toastAction = useToastAction();
  const { user, setUser } = useAuth();
  const twoFactorAcceptedMethods = useGlobalStore((state) => state.settings.app.twoFactorAcceptedMethods);
  const { isLastAcceptedMethod } = useTwoFactorRequirement();

  const isLastKey = total <= 1;

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<
    z.infer<typeof userSecurityKeyDeleteSchema>
  >({
    initialValues: {
      password: '',
    },
    validate: zod4Resolver(userSecurityKeyDeleteSchema.extend({ password: reauthPasswordSchema(user?.hasPassword) })),
    onClose: props.onClose,
    onSubmit: async (values) => {
      await toastAction(deleteSecurityKey(securityKey.uuid, { password: reauthPassword(user, values.password) }), {
        success: t('pages.account.securityKeys.modal.deleteSecurityKey.toast.deleted', {}),
        invalidate: [queryKeys.user.securityKeys.all()],
      });

      if (isLastKey) {
        setUser(withTwoFactorMethod(user!, twoFactorAcceptedMethods, 'security_key', false));
      }
    },
  });

  return (
    <FormModal
      title={t('pages.account.securityKeys.modal.deleteSecurityKey.title', {})}
      isDirty={isDirty}
      loading={loading}
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack>
        <Text>{t('common.modal.deleteFromAccount.content', { name: securityKey.name }).md()}</Text>

        {isLastKey && isLastAcceptedMethod('security_key') && (
          <Alert color='yellow' icon={faExclamationTriangle}>
            {t('pages.account.account.containers.twoFactor.lastAcceptedMethod', {})}
          </Alert>
        )}

        <ReauthFields inputProps={form.getInputProps('password')} />

        <FormModalFooter
          submitLabel={t('common.button.delete', {})}
          submitColor='red'
          loading={loading}
          disabled={!form.isValid()}
          onClose={handleClose}
        />
      </Stack>
    </FormModal>
  );
}
