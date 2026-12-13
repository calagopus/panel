import { useState } from 'react';
import updatePasswordLogin from '@/api/me/account/updatePasswordLogin.ts';
import Button from '@/elements/buttons/Button.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function PasswordLoginToggleButton() {
  const { t } = useTranslations();
  const toastAction = useToastAction();
  const { user, setUser } = useAuth();

  const disabled = Boolean(user?.passwordLoginDisabled);
  const hasSecurityKey = user!.twoFactorMethods.includes('security_key');

  const [opened, setOpened] = useState(false);

  return (
    <>
      <ConfirmationModal
        title={
          disabled
            ? t('pages.account.account.containers.passwordLogin.modal.enable.title', {})
            : t('pages.account.account.containers.passwordLogin.modal.disable.title', {})
        }
        opened={opened}
        onClose={() => setOpened(false)}
        confirm={disabled ? t('common.button.enable', {}) : t('common.button.disable', {})}
        confirmColor={disabled ? 'blue' : 'red'}
        onConfirmed={() =>
          toastAction(updatePasswordLogin({ disabled: !disabled }), {
            success: t('pages.account.account.containers.passwordLogin.toast.updated', {}),
          }).then(() => {
            setUser({ ...user!, passwordLoginDisabled: !disabled });
            setOpened(false);
          })
        }
      >
        {disabled
          ? t('pages.account.account.containers.passwordLogin.modal.enable.description', {}).md()
          : t('pages.account.account.containers.passwordLogin.modal.disable.description', {}).md()}
      </ConfirmationModal>

      <ConditionalTooltip
        enabled={!disabled && !hasSecurityKey}
        label={t('pages.account.account.containers.passwordLogin.tooltip.needsSecurityKey', {})}
      >
        <Button
          color={disabled ? undefined : 'red'}
          onClick={() => setOpened(true)}
          disabled={!disabled && !hasSecurityKey}
        >
          {disabled ? t('common.button.enable', {}) : t('common.button.disable', {})}
        </Button>
      </ConditionalTooltip>
    </>
  );
}
