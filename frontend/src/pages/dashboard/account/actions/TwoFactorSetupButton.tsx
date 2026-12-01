import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { useModalsStack } from '@mantine/core';
import QRCode from 'qrcode';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import enableTwoFactor from '@/api/me/account/enableTwoFactor.ts';
import getTwoFactor, { TwoFactorSetupResponse } from '@/api/me/account/getTwoFactor.ts';
import Button from '@/elements/buttons/Button.tsx';
import CopyOnClick from '@/elements/CopyOnClick.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import ReauthFields from '@/elements/input/ReauthFields.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { Modal } from '@/elements/modals/Modal.tsx';
import RecoveryCodesModal from '@/elements/modals/RecoveryCodesModal.tsx';
import Code from '@/elements/typography/Code.tsx';
import Text from '@/elements/typography/Text.tsx';
import { reauthPassword } from '@/lib/auth/reauth.ts';
import { withTwoFactorMethod } from '@/lib/auth/twoFactor.ts';
import { dashboardTwoFactorEnableSchema, reauthPasswordSchema } from '@/lib/schemas/dashboard.ts';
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
  const twoFactorAcceptedMethods = useGlobalStore((state) => state.settings.app.twoFactorAcceptedMethods);

  const stageStack = useModalsStack(['setup', 'recovery']);

  const [token, setToken] = useState<TwoFactorSetupResponse | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);

  const schema = useMemo(
    () => dashboardTwoFactorEnableSchema.extend({ password: reauthPasswordSchema(user?.hasPassword) }),
    [user?.hasPassword],
  );

  const { form, handleSubmit, loading } = useAsyncForm<z.infer<typeof dashboardTwoFactorEnableSchema>>({
    initialValues: {
      code: '',
      password: '',
    },
    schema,
    onSubmit: async (values) => {
      const { recoveryCodes } = await enableTwoFactor({ ...values, password: reauthPassword(user, values.password) });

      setRecoveryCodes(recoveryCodes);
      addToast(t('pages.account.account.containers.twoFactor.toast.enabled', {}), 'warning');
      stageStack.open('recovery');
    },
  });

  useEffect(() => {
    if (stageStack.state.setup) {
      toastAction.safe(getTwoFactor()).then((response) => response && setToken(response));
    } else {
      setRecoveryCodes([]);
      form.reset();
    }
  }, [stageStack.state.setup]);

  const setCanvasRef = useCallback(
    (node: HTMLCanvasElement | null) => {
      if (!node || !token?.otpUrl) return;
      QRCode.toCanvas(node, token.otpUrl);
    },
    [token],
  );

  const finishEnabling = () => {
    setUser({ ...withTwoFactorMethod(user!, twoFactorAcceptedMethods, 'totp', true), totpEnabled: true });
    stageStack.closeAll();
  };

  return (
    <>
      <Modal.Stack>
        <FormModal
          {...stageStack.register('setup')}
          title={t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.title', {})}
          loading={loading}
          onSubmit={handleSubmit}
        >
          {Math.abs(timeOffset) > MAX_CLOCK_OFFSET && (
            <Alert icon={faExclamationTriangle} color='yellow' className='mb-4' title={t('common.alert.warning', {})}>
              {t('common.alert.clockOffset', {
                offset: String(Math.round(timeOffset / 1000)),
              })}
            </Alert>
          )}

          <Stack>
            <Text>{t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.description', {})}</Text>
            {!token ? (
              <Spinner.Centered />
            ) : (
              <div className='flex flex-col items-center justify-center my-4'>
                <div className='flex items-center justify-center w-56 h-56 p-2 bg-white rounded-md'>
                  <canvas ref={setCanvasRef}></canvas>
                </div>
                <div className='mt-2'>
                  <CopyOnClick content={token.secret}>
                    <Code>{token.secret.match(/.{1,4}/g)?.join(' ')}</Code>
                  </CopyOnClick>
                </div>
              </div>
            )}
            <Text>{t('pages.account.account.containers.twoFactor.modal.setupTwoFactor.descriptionQR', {})}</Text>

            <TextInput
              withAsterisk
              label={t('common.form.authenticationCode', {})}
              placeholder='000000'
              autoComplete='one-time-code'
              {...form.getInputProps('code')}
            />

            <ReauthFields inputProps={form.getInputProps('password')} />

            <FormModalFooter
              submitLabel={t('common.button.enable', {})}
              loading={loading}
              disabled={!form.isValid()}
              onClose={() => stageStack.closeAll()}
            />
          </Stack>
        </FormModal>

        <RecoveryCodesModal {...stageStack.register('recovery')} codes={recoveryCodes} onClose={finishEnabling} />
      </Modal.Stack>

      <Button onClick={() => stageStack.open('setup')}>
        {t('pages.account.account.containers.twoFactor.button.setupTwoFactor', {})}
      </Button>
    </>
  );
}
