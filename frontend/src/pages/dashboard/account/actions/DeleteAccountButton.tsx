import { useState } from 'react';
import deleteAccount from '@/api/me/account/deleteAccount.ts';
import Button from '@/elements/buttons/Button.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function DeleteAccountButton() {
  const { t } = useTranslations();
  const { user } = useAuth();

  const [opened, setOpened] = useState(false);

  return (
    <>
      <ConfirmationModal
        title={t('pages.account.account.containers.deleteAccount.modal.title', {})}
        opened={opened}
        onClose={() => setOpened(false)}
        confirm={t('common.button.delete', {})}
        onConfirmed={() =>
          deleteAccount().then(() => {
            window.location.href = '/';
          })
        }
      >
        {t('pages.account.account.containers.deleteAccount.modal.description', {}).md()}
      </ConfirmationModal>

      <ConditionalTooltip
        enabled={user!.admin}
        label={t('pages.account.account.containers.deleteAccount.tooltip.admin', {})}
      >
        <Button color='red' onClick={() => setOpened(true)} disabled={user!.admin}>
          {t('common.button.delete', {})}
        </Button>
      </ConditionalTooltip>
    </>
  );
}
