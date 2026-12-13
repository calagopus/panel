import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { useState } from 'react';
import disableTwoFactor from '@/api/me/account/disableTwoFactor.ts';
import Button from '@/elements/buttons/Button.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import Text from '@/elements/typography/Text.tsx';
import { withTwoFactorMethod } from '@/lib/auth/twoFactor.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useTwoFactorRequirement } from '@/plugins/auth/useTwoFactorRequirement.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';

export default function TwoFactorDisableButton() {
  const { t } = useTranslations();
  const toastAction = useToastAction();
  const { user, setUser } = useAuth();
  const twoFactorAcceptedMethods = useGlobalStore((state) => state.settings.app.twoFactorAcceptedMethods);
  const { isLastAcceptedMethod } = useTwoFactorRequirement();

  const [opened, setOpened] = useState(false);

  return (
    <>
      <ConfirmationModal
        title={t('pages.account.account.containers.twoFactor.modal.disableTwoFactor.title', {})}
        opened={opened}
        onClose={() => setOpened(false)}
        confirm={t('common.button.disable', {})}
        onConfirmed={() =>
          toastAction(disableTwoFactor(), {
            success: t('pages.account.account.containers.twoFactor.toast.disabled', {}),
            invalidate: [queryKeys.user.reauthentication.all()],
          }).then(() => {
            setUser({ ...withTwoFactorMethod(user!, twoFactorAcceptedMethods, 'totp', false), totpEnabled: false });
            setOpened(false);
          })
        }
      >
        <Stack>
          <Text>{t('pages.account.account.containers.twoFactor.modal.disableTwoFactor.description', {}).md()}</Text>

          {isLastAcceptedMethod('totp') && (
            <Alert color='yellow' icon={faExclamationTriangle}>
              {t('pages.account.account.containers.twoFactor.lastAcceptedMethod', {})}
            </Alert>
          )}
        </Stack>
      </ConfirmationModal>

      <Button color='red' onClick={() => setOpened(true)}>
        {t('common.button.disableTwoFactor', {})}
      </Button>
    </>
  );
}
