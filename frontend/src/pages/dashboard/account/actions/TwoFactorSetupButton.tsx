import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { QRCode, useModalsStack } from '@mantine/core';
import { FormEvent, useEffect, useState } from 'react';
import { z } from 'zod';
import enableTwoFactor from '@/api/me/account/enableTwoFactor.ts';
import getTwoFactor, { TwoFactorSetupResponse } from '@/api/me/account/getTwoFactor.ts';
import { CopyButton } from '@/components/copy-button.tsx';
import { Button } from '@/components/ui/button.tsx';
import { Field, FieldError, FieldLabel } from '@/components/ui/field.tsx';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp.tsx';
import { Spinner } from '@/components/ui/spinner.tsx';
import TwoFactorSetupSteps from '@/elements/auth/TwoFactorSetupSteps.tsx';
import MantineButton from '@/elements/buttons/Button.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import { Modal } from '@/elements/modals/Modal.tsx';
import RecoveryCodesModal from '@/elements/modals/RecoveryCodesModal.tsx';
import { ensureReauthentication } from '@/lib/auth/ensureReauthentication.ts';
import { withTwoFactorMethod } from '@/lib/auth/twoFactor.ts';
import { dashboardTwoFactorEnableSchema } from '@/lib/schemas/dashboard.ts';
import { useAsyncForm } from '@/plugins/form/useAsyncForm.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';

const MAX_CLOCK_OFFSET = 5000;

export default function TwoFactorSetupButton() {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const toastAction = useToastAction();
  const { user, setUser } = useAuth();
  const timeOffset = useGlobalStore((state) => state.timeOffset);
  const settings = useGlobalStore((state) => state.settings);
  const twoFactorAcceptedMethods = settings.app.twoFactorAcceptedMethods;

  const stageStack = useModalsStack(['setup', 'recovery']);

  const [token, setToken] = useState<TwoFactorSetupResponse | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);
  const [setupStep, setSetupStep] = useState(0);

  const { form, handleSubmit, loading } = useAsyncForm<z.infer<typeof dashboardTwoFactorEnableSchema>>({
    initialValues: {
      code: '',
    },
    schema: dashboardTwoFactorEnableSchema,
    onSubmit: async (values) => {
      const { recoveryCodes } = await enableTwoFactor(values);

      setRecoveryCodes(recoveryCodes);
      addToast(t('pages.account.account.containers.twoFactor.toast.enabled', {}), 'warning');
      stageStack.close('setup');
      stageStack.open('recovery');
    },
  });

  useEffect(() => {
    if (stageStack.state.setup && !stageStack.state.recovery) {
      setSetupStep(0);
      setToken(null);
      toastAction.safe(getTwoFactor()).then((response) => response && setToken(response));
    } else if (!stageStack.state.setup && !stageStack.state.recovery) {
      setRecoveryCodes([]);
      setSetupStep(0);
      form.reset();
    }
  }, [stageStack.state.setup, stageStack.state.recovery]);

  const finishEnabling = () => {
    setUser({ ...withTwoFactorMethod(user!, twoFactorAcceptedMethods, 'totp', true), totpEnabled: true });
    stageStack.closeAll();
  };

  const submitSetup = (event: FormEvent<HTMLFormElement>) => {
    if (setupStep === 0) {
      event.preventDefault();
      setSetupStep(1);
      return;
    }

    handleSubmit(event);
  };

  const stepLabels = [
    t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.scanLabel', {}),
    t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.verifyLabel', {}),
    t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.recoveryLabel', {}),
  ];
  const stepLabel = t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.step', {
    step: String(setupStep + 1),
    count: '3',
  });
  const codeError = form.errors.code;
  const groupedSecret = token?.secret
    .replace(/\s+/g, '')
    .match(/.{1,4}/g)
    ?.join(' ');

  return (
    <>
      <Modal.Stack>
        <FormModal
          {...stageStack.register('setup')}
          title={
            setupStep === 0
              ? t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.scanTitle', {})
              : t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.verifyTitle', {})
          }
          loading={loading}
          className='auth-shadcn'
          onSubmit={submitSetup}
        >
          <div className='flex flex-col gap-5'>
            <TwoFactorSetupSteps step={setupStep} labels={stepLabels} label={stepLabel} />

            <div className='flex flex-col gap-1.5'>
              <p className='text-sm text-muted-foreground'>
                {setupStep === 0
                  ? t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.scanDescription', {
                      name: settings.app.name,
                    })
                  : t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.verifyDescription', {
                      name: settings.app.name,
                    })}
              </p>
            </div>

            {Math.abs(timeOffset) > MAX_CLOCK_OFFSET && (
              <Alert icon={faExclamationTriangle} color='yellow' title={t('common.alert.warning', {})}>
                {t('common.alert.clockOffset', {
                  offset: String(Math.round(timeOffset / 1000)),
                })}
              </Alert>
            )}

            {setupStep === 0 ? (
              !token ? (
                <div role='status' className='flex justify-center py-8'>
                  <Spinner />
                </div>
              ) : (
                <div className='flex flex-col gap-5' data-slot='two-factor-setup-scan'>
                  <div
                    role='img'
                    aria-label={t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.scanTitle', {})}
                    className='mx-auto inline-flex rounded-lg border bg-background p-3'
                  >
                    <QRCode value={token.otpUrl} size={192} margin={2} className='rounded-md overflow-hidden' />
                  </div>

                  <div className='flex flex-col gap-1.5' data-slot='two-factor-setup-secret'>
                    <span className='text-sm font-medium'>
                      {t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.secretLabel', {})}
                    </span>
                    <div className='flex items-center justify-between gap-2 rounded-md border bg-background ps-3 pe-1'>
                      <span dir='ltr' className='select-all text-sm tracking-wide tabular-nums'>
                        {groupedSecret}
                      </span>
                      <CopyButton
                        value={token.secret.replace(/\s+/g, '')}
                        size='sm'
                        label={t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.copySetupKey', {})}
                        copiedLabel={t('elements.copyOnClick.toast.copied', {})}
                        errorLabel={t('elements.copyOnClick.toast.failed', {})}
                        onCopy={() => addToast(t('elements.copyOnClick.toast.copied', {}), 'success')}
                        onCopyError={() => addToast(t('elements.copyOnClick.toast.failed', {}), 'error')}
                      />
                    </div>
                  </div>
                </div>
              )
            ) : (
              <Field data-invalid={Boolean(codeError) || undefined} data-slot='two-factor-setup-code'>
                <FieldLabel htmlFor='two-factor-setup-code-input'>{t('common.form.authenticationCode', {})}</FieldLabel>
                <div dir='ltr'>
                  <InputOTP
                    id='two-factor-setup-code-input'
                    maxLength={6}
                    value={form.values.code}
                    onChange={(value) => form.setFieldValue('code', value)}
                    pattern='^\d+$'
                    inputMode='numeric'
                    autoComplete='one-time-code'
                    autoFocus
                    disabled={loading}
                    aria-invalid={Boolean(codeError) || undefined}
                    aria-describedby={codeError ? 'two-factor-setup-code-error' : undefined}
                    containerClassName='justify-between'
                  >
                    <InputOTPGroup className='w-full justify-between'>
                      {Array.from({ length: 6 }, (_, index) => (
                        <InputOTPSlot key={index} index={index} className='h-10 flex-1 sm:h-11' />
                      ))}
                    </InputOTPGroup>
                  </InputOTP>
                </div>
                <FieldError id='two-factor-setup-code-error'>{codeError}</FieldError>
              </Field>
            )}

            <div className='flex items-center justify-between gap-3 border-t pt-4'>
              {setupStep === 0 ? (
                <>
                  <Button type='button' variant='ghost' onClick={() => stageStack.closeAll()}>
                    {t('common.button.cancel', {})}
                  </Button>
                  <Button type='submit' disabled={!token || loading}>
                    {t('common.button.continue', {})}
                  </Button>
                </>
              ) : (
                <>
                  <Button type='button' variant='ghost' disabled={loading} onClick={() => setSetupStep(0)}>
                    {t('common.button.back', {})}
                  </Button>
                  <Button type='submit' disabled={loading || !form.isValid()}>
                    {loading && <Spinner />}
                    {loading
                      ? t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.verifying', {})
                      : t('common.button.verify', {})}
                  </Button>
                </>
              )}
            </div>
          </div>
        </FormModal>

        <RecoveryCodesModal
          {...stageStack.register('recovery')}
          codes={recoveryCodes}
          requireSaved
          showSetupSteps
          onClose={finishEnabling}
        />
      </Modal.Stack>

      <MantineButton
        onClick={() =>
          toastAction.safe(ensureReauthentication('full')).then((confirmed) => {
            if (confirmed) stageStack.open('setup');
          })
        }
      >
        {t('pages.account.account.containers.twoFactor.button.setupTwoFactor', {})}
      </MantineButton>
    </>
  );
}
