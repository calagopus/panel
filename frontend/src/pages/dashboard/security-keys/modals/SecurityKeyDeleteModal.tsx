import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { ModalProps } from '@mantine/core';
import { z } from 'zod';
import deleteSecurityKey from '@/api/me/security-keys/deleteSecurityKey.ts';
import Alert from '@/elements/feedback/Alert.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import Text from '@/elements/typography/Text.tsx';
import { withTwoFactorMethod } from '@/lib/auth/twoFactor.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userSecurityKeySchema } from '@/lib/schemas/user/securityKeys.ts';
import { useTwoFactorRequirement } from '@/plugins/auth/useTwoFactorRequirement.ts';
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

  return (
    <ConfirmationModal
      {...props}
      title={t('pages.account.securityKeys.modal.deleteSecurityKey.title', {})}
      confirm={t('common.button.delete', {})}
      onConfirmed={() =>
        toastAction(deleteSecurityKey(securityKey.uuid), {
          success: t('pages.account.securityKeys.modal.deleteSecurityKey.toast.deleted', {}),
          invalidate: [queryKeys.user.securityKeys.all(), queryKeys.user.reauthentication.all()],
        }).then(() => {
          if (isLastKey) {
            setUser(withTwoFactorMethod(user!, twoFactorAcceptedMethods, 'security_key', false));
          }

          props.onClose();
        })
      }
    >
      <Stack>
        <Text>{t('common.modal.deleteFromAccount.content', { name: securityKey.name }).md()}</Text>

        {isLastKey && isLastAcceptedMethod('security_key') && (
          <Alert color='yellow' icon={faExclamationTriangle}>
            {t('pages.account.account.containers.twoFactor.lastAcceptedMethod', {})}
          </Alert>
        )}
      </Stack>
    </ConfirmationModal>
  );
}
