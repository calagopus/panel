import { ModalProps } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { AnimatePresence, LazyMotion, m } from 'motion/react';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { httpErrorToHuman } from '@/api/axios.ts';
import createSecurityKey from '@/api/me/security-keys/createSecurityKey.ts';
import deleteSecurityKey from '@/api/me/security-keys/deleteSecurityKey.ts';
import postSecurityKeyChallenge from '@/api/me/security-keys/postSecurityKeyChallenge.ts';
import PasskeyAnimation, {
  PASSKEY_ERROR_DURATION,
  PASSKEY_SUCCESS_DURATION,
  PasskeyAnimationState,
  waitForPasskeyAnimation,
} from '@/elements/feedback/PasskeyAnimation.tsx';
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

const loadMotionFeatures = () => import('@/lib/motionFeatures.ts').then((module) => module.default);

class HandledSetupError extends Error {}

type SetupPhase = 'form' | Exclude<PasskeyAnimationState, 'idle'>;

export default function SecurityKeyCreateModal(props: ModalProps) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const { user, setUser } = useAuth();
  const settings = useGlobalStore((state) => state.settings);

  const allowDiscoverable = settings.webauthn?.allowDiscoverable !== false;
  const [phase, setPhase] = useState<SetupPhase>('form');

  useEffect(() => {
    if (props.opened) setPhase('form');
  }, [props.opened]);

  const failSetup = async (): Promise<never> => {
    setPhase('error');
    await waitForPasskeyAnimation(PASSKEY_ERROR_DURATION);
    setPhase('form');
    throw new HandledSetupError();
  };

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
    onError: (error) => {
      if (!(error instanceof HandledSetupError)) {
        addToast(httpErrorToHuman(error), 'error');
      }
    },
    onSubmit: async (values) => {
      const [key, options] = await createSecurityKey({ ...values, password: reauthPassword(user, values.password) });

      setPhase('waiting');
      const credential = await createCredential(key.uuid, options);
      if (!credential) return failSetup();

      setPhase('verifying');
      try {
        await postSecurityKeyChallenge(key.uuid, credential as PublicKeyCredential);
      } catch (error) {
        console.error(error);
        addToast(httpErrorToHuman(error), 'error');
        deleteSecurityKey(key.uuid).catch(() => null);
        return failSetup();
      }

      setPhase('success');
      addToast(t('pages.account.securityKeys.modal.createSecurityKey.toast.created', {}), 'success');
      setUser(withTwoFactorMethod(user!, settings.app.twoFactorAcceptedMethods, 'security_key', true));
      queryClient.invalidateQueries({ queryKey: queryKeys.user.securityKeys.all() });

      await waitForPasskeyAnimation(PASSKEY_SUCCESS_DURATION);
    },
  });

  const phaseLabels: Record<Exclude<SetupPhase, 'form'>, { title: string; description: string }> = {
    waiting: {
      title: t('pages.account.securityKeys.modal.createSecurityKey.state.waiting.title', {}),
      description: t('pages.account.securityKeys.modal.createSecurityKey.state.waiting.description', {}),
    },
    verifying: {
      title: t('pages.account.securityKeys.modal.createSecurityKey.state.verifying.title', {}),
      description: t('pages.account.securityKeys.modal.createSecurityKey.state.verifying.description', {}),
    },
    success: {
      title: t('pages.account.securityKeys.modal.createSecurityKey.state.success.title', {}),
      description: t('pages.account.securityKeys.modal.createSecurityKey.state.success.description', {
        name: form.values.name,
      }),
    },
    error: {
      title: t('pages.account.securityKeys.modal.createSecurityKey.state.error.title', {}),
      description: t('pages.account.securityKeys.modal.createSecurityKey.state.error.description', {}),
    },
  };

  return (
    <FormModal
      title={t('pages.account.securityKeys.modal.createSecurityKey.title', {})}
      isDirty={isDirty}
      loading={loading}
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <LazyMotion features={loadMotionFeatures}>
        <AnimatePresence mode='wait' initial={false}>
          {phase === 'form' ? (
            <m.div
              key='form'
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.18 }}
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
                    description={t(
                      'pages.account.securityKeys.modal.createSecurityKey.allowUsernamelessLoginDescription',
                      {},
                    )}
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
            </m.div>
          ) : (
            <m.div
              key='ceremony'
              className='py-4'
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.2 }}
            >
              <PasskeyAnimation
                state={phase}
                title={phaseLabels[phase].title}
                description={phaseLabels[phase].description}
              />
            </m.div>
          )}
        </AnimatePresence>
      </LazyMotion>
    </FormModal>
  );
}
