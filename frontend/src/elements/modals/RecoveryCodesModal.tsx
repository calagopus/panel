import { faDownload } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { DownloadTrigger, ModalProps } from '@mantine/core';
import { useEffect, useId, useState } from 'react';
import { CopyButton } from '@/components/copy-button.tsx';
import { Button } from '@/components/ui/button.tsx';
import { Checkbox } from '@/components/ui/checkbox.tsx';
import { Field, FieldLabel } from '@/components/ui/field.tsx';
import TwoFactorSetupSteps from '@/elements/auth/TwoFactorSetupSteps.tsx';
import CopyOnClick from '@/elements/CopyOnClick.tsx';
import { Modal } from '@/elements/modals/Modal.tsx';
import { cn } from '@/lib/utils.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type RecoveryCodesModalProps = Omit<ModalProps, 'title' | 'children'> & {
  codes: string[];
  /** Require the user to confirm that they saved the codes before finishing. */
  requireSaved?: boolean;
  /** Show the third step of the TOTP enrollment indicator. */
  showSetupSteps?: boolean;
};

export default function RecoveryCodesModal({
  codes,
  requireSaved = false,
  showSetupSteps = false,
  onClose,
  ...props
}: RecoveryCodesModalProps) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const [saved, setSaved] = useState(false);
  const checkboxId = useId();
  const joined = codes.join('\n');
  const canClose = !requireSaved || saved;

  useEffect(() => {
    if (!props.opened) setSaved(false);
  }, [props.opened, joined]);

  const close = () => {
    if (canClose) onClose?.();
  };

  const copied = () => addToast(t('elements.copyOnClick.toast.copied', {}), 'success');
  const copyFailed = () => addToast(t('elements.copyOnClick.toast.failed', {}), 'error');
  const stepLabels = [
    t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.scanLabel', {}),
    t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.verifyLabel', {}),
    t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.recoveryLabel', {}),
  ];

  return (
    <Modal
      {...props}
      className={cn('auth-shadcn', props.className)}
      title={
        showSetupSteps
          ? t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.recoveryTitle', {})
          : t('pages.account.account.containers.twoFactor.modal.recoveryCodes.title', {})
      }
      onClose={close}
      closeOnEscape={canClose}
      withCloseButton={canClose}
    >
      <div className='flex flex-col gap-5'>
        {showSetupSteps && (
          <TwoFactorSetupSteps
            step={2}
            labels={stepLabels}
            label={t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.step', {
              step: '3',
              count: '3',
            })}
          />
        )}

        <p className='text-sm text-muted-foreground'>
          {showSetupSteps
            ? t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.recoveryDescription', {})
            : t('pages.account.account.containers.twoFactor.modal.recoveryCodes.description', {})}
        </p>

        <CopyOnClick content={joined} className='block w-full text-left'>
          <span
            dir='ltr'
            className='grid grid-cols-2 gap-px overflow-hidden rounded-md border bg-border'
            data-slot='recovery-code-grid'
          >
            {codes.map((code) => (
              <span
                key={code}
                data-slot='recovery-code'
                className='bg-background px-3 py-2 text-center text-sm tracking-wide tabular-nums'
              >
                {code}
              </span>
            ))}
          </span>
        </CopyOnClick>

        <div className='grid grid-cols-2 gap-2'>
          <CopyButton
            value={joined}
            variant='outline'
            className='w-full'
            label={t('pages.account.account.containers.twoFactor.modal.recoveryCodes.copyAllLabel', {})}
            copiedLabel={t('elements.copyOnClick.toast.copied', {})}
            errorLabel={t('elements.copyOnClick.toast.failed', {})}
            onCopy={copied}
            onCopyError={copyFailed}
          >
            {t('pages.account.account.containers.twoFactor.modal.recoveryCodes.copyAll', {})}
          </CopyButton>
          <DownloadTrigger data={joined} fileName='recovery-codes.txt' mimeType='text/plain'>
            {({ download }) => (
              <Button type='button' variant='outline' onClick={download} className='w-full'>
                <FontAwesomeIcon icon={faDownload} />
                {t('common.button.download', {})}
              </Button>
            )}
          </DownloadTrigger>
        </div>

        {requireSaved && (
          <Field orientation='horizontal' className='gap-2'>
            <Checkbox id={checkboxId} checked={saved} onCheckedChange={(value) => setSaved(value === true)} />
            <FieldLabel htmlFor={checkboxId} className='cursor-pointer'>
              {t('pages.account.account.containers.twoFactor.modal.recoveryCodes.savedConfirmation', {})}
            </FieldLabel>
          </Field>
        )}

        <div className={cn('flex items-center gap-3 border-t pt-4', requireSaved ? 'justify-between' : 'justify-end')}>
          {requireSaved ? (
            <>
              <span className='text-sm text-muted-foreground'>
                {t('pages.account.account.containers.twoFactor.modal.recoveryCodes.shownOnce', {})}
              </span>
              <Button type='button' onClick={close} disabled={!canClose}>
                {t('pages.account.account.containers.twoFactor.modal.recoveryCodes.finish', {})}
              </Button>
            </>
          ) : (
            <Button type='button' variant='outline' onClick={close}>
              {t('common.button.close', {})}
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
