import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { useModalsStack } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { httpErrorToHuman, isCancelledError } from '@/api/axios.ts';
import disableEmailTwoFactor from '@/api/me/account/disableEmailTwoFactor.ts';
import enableEmailTwoFactor from '@/api/me/account/enableEmailTwoFactor.ts';
import Button from '@/elements/buttons/Button.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import { Modal } from '@/elements/modals/Modal.tsx';
import RecoveryCodesModal from '@/elements/modals/RecoveryCodesModal.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import Text from '@/elements/typography/Text.tsx';
import { withTwoFactorMethod } from '@/lib/auth/twoFactor.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useTwoFactorRequirement } from '@/plugins/auth/useTwoFactorRequirement.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';

const UNAVAILABLE_ERROR = 'email two-factor authentication is not available';

export default function EmailTwoFactorToggleButton() {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const { user, setUser } = useAuth();
  const twoFactorAcceptedMethods = useGlobalStore((state) => state.settings.app.twoFactorAcceptedMethods);
  const { isLastAcceptedMethod } = useTwoFactorRequirement();

  const enabled = Boolean(user?.emailTwoFactorEnabled);

  const stageStack = useModalsStack(['toggle', 'recovery']);

  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [unavailable, setUnavailable] = useState(false);

  const setEmailTwoFactor = (value: boolean) =>
    setUser({
      ...withTwoFactorMethod(user!, twoFactorAcceptedMethods, 'email', value),
      emailTwoFactorEnabled: value,
    });

  const onError = (error: unknown) => {
    if (isCancelledError(error)) return;

    const message = httpErrorToHuman(error);

    if (!enabled && message === UNAVAILABLE_ERROR) {
      setUnavailable(true);
      stageStack.closeAll();
      addToast(t('pages.account.account.containers.emailTwoFactor.tooltip.unavailable', {}), 'error');
      return;
    }

    addToast(message, 'error');
  };

  const doToggle = async () => {
    if (enabled) {
      await disableEmailTwoFactor();
      addToast(t('pages.account.account.containers.emailTwoFactor.toast.disabled', {}), 'success');
      stageStack.closeAll();
      setEmailTwoFactor(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.user.reauthentication.all() });
    } else {
      const { recoveryCodes } = await enableEmailTwoFactor();
      setRecoveryCodes(recoveryCodes);
      stageStack.close('toggle');
      stageStack.open('recovery');
    }
  };

  useEffect(() => {
    if (!stageStack.state.toggle && !stageStack.state.recovery) {
      setRecoveryCodes([]);
    }
  }, [stageStack.state.toggle, stageStack.state.recovery]);

  const finishEnabling = () => {
    setEmailTwoFactor(true);
    stageStack.closeAll();
  };

  return (
    <>
      <Modal.Stack>
        <ConfirmationModal
          {...stageStack.register('toggle')}
          title={
            enabled
              ? t('pages.account.account.containers.emailTwoFactor.modal.disable.title', {})
              : t('pages.account.account.containers.emailTwoFactor.modal.enable.title', {})
          }
          confirm={enabled ? t('common.button.disable', {}) : t('common.button.enable', {})}
          confirmColor={enabled ? 'red' : 'blue'}
          onConfirmed={() => doToggle().catch(onError)}
        >
          <Stack>
            <Text>
              {enabled
                ? t('pages.account.account.containers.emailTwoFactor.modal.disable.description', {}).md()
                : t('pages.account.account.containers.emailTwoFactor.modal.enable.description', {
                    email: user?.email ?? '',
                  }).md()}
            </Text>

            {enabled && isLastAcceptedMethod('email') && (
              <Alert color='yellow' icon={faExclamationTriangle}>
                {t('pages.account.account.containers.twoFactor.lastAcceptedMethod', {})}
              </Alert>
            )}
          </Stack>
        </ConfirmationModal>

        <RecoveryCodesModal {...stageStack.register('recovery')} codes={recoveryCodes} onClose={finishEnabling} />
      </Modal.Stack>

      <ConditionalTooltip
        enabled={!enabled && unavailable}
        label={t('pages.account.account.containers.emailTwoFactor.tooltip.unavailable', {})}
      >
        <Button
          color={enabled ? 'red' : undefined}
          disabled={!enabled && unavailable}
          onClick={() => stageStack.open('toggle')}
        >
          {enabled
            ? t('pages.account.account.containers.twoFactor.button.disableEmail', {})
            : t('pages.account.account.containers.twoFactor.button.enableEmail', {})}
        </Button>
      </ConditionalTooltip>
    </>
  );
}
