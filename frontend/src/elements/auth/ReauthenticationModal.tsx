import { faExclamationTriangle, faKey } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { AnimatePresence } from 'motion/react';
import { ReactNode, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { getHttpStatus, httpErrorToHuman } from '@/api/axios.ts';
import getReauthentication from '@/api/me/account/reauthentication/getReauthentication.ts';
import getReauthenticationSecurityKeyChallenge from '@/api/me/account/reauthentication/getReauthenticationSecurityKeyChallenge.ts';
import reauthenticate from '@/api/me/account/reauthentication/reauthenticate.ts';
import sendReauthenticationEmailCode from '@/api/me/account/reauthentication/sendReauthenticationEmailCode.ts';
import OAuthProviderButton from '@/elements/auth/OAuthProviderButton.tsx';
import ResendCodeButton, { RESEND_CODE_COOLDOWN } from '@/elements/auth/ResendCodeButton.tsx';
import Button from '@/elements/buttons/Button.tsx';
import Avatar from '@/elements/data-display/Avatar.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import ErrorState from '@/elements/feedback/ErrorState.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import HiddenUsernameInput from '@/elements/input/HiddenUsernameInput.tsx';
import PasswordInput from '@/elements/input/PasswordInput.tsx';
import RecoveryCodeInput from '@/elements/input/RecoveryCodeInput.tsx';
import TwoFactorCodeInput from '@/elements/input/TwoFactorCodeInput.tsx';
import Divider from '@/elements/layout/Divider.tsx';
import { Modal } from '@/elements/modals/Modal.tsx';
import {
  AnimatedHeight,
  CollapsibleAlert,
  StepItem,
  StepMotionProvider,
  StepTransition,
  useShake,
  useStepDirection,
} from '@/elements/motion/StepMotion.tsx';
import Text from '@/elements/typography/Text.tsx';
import { type ReauthenticationLevel, satisfiesReauthentication } from '@/lib/auth/reauthentication.ts';
import { webauthnErrorMessage } from '@/lib/auth/webauthn.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { authReauthenticationPasswordSchema, authTotpSchema } from '@/lib/schemas/auth.ts';
import { liveValidation } from '@/plugins/form/liveValidation.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

const viewOrder = ['password', 'totp', 'email', 'email-sent', 'recovery', 'security-key', 'oauth'] as const;

type View = (typeof viewOrder)[number];

interface ReauthenticationFlowProps {
  level: ReauthenticationLevel;
  onConfirmed: () => void;
}

function ReauthenticationFlow({ level, onConfirmed }: ReauthenticationFlowProps) {
  const { t } = useTranslations();
  const { user } = useAuth();
  const location = useLocation();

  const {
    data: status,
    fetchedAfterMount,
    error: statusError,
    refetch: refetchStatus,
  } = useResource({
    queryKey: queryKeys.user.reauthentication.all(),
    queryFn: getReauthentication,
  });

  const methods = fetchedAfterMount ? status?.methods : undefined;
  const hasPassword = !!methods?.password;
  const hasTotp = !!methods?.twoFactor.includes('totp');
  const hasEmail = !!methods?.twoFactor.includes('email');
  const hasSecurityKey = !!methods?.securityKey;
  const hasCode = hasTotp || hasEmail;
  const codeView: View = hasTotp ? 'totp' : 'email';
  const secondFactorRequired = level === 'full' && (hasCode || hasSecurityKey);

  const initialView = (): View | null => {
    if (!methods) return null;
    if (level === 'full' && hasSecurityKey && !hasCode) return 'security-key';
    if (hasPassword) return 'password';
    if (hasCode) return codeView;
    if (hasSecurityKey) return 'security-key';
    if (methods.oauthProviders.length > 0) return 'oauth';

    return null;
  };

  const [step, setStep] = useState<View | null>(null);
  const [passwordConfirmed, setPasswordConfirmed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [resendAt, setResendAt] = useState<number>();
  const [error, setError] = useState('');
  const [cardRef, shakeCard] = useShake<HTMLFormElement>();
  const submitting = useRef(false);

  const view = step ?? initialView();
  const direction = useStepDirection(viewOrder, view ?? 'password');

  const passwordForm = useForm({
    initialValues: {
      password: '',
    },
    ...liveValidation,
    validate: zod4Resolver(authReauthenticationPasswordSchema),
  });

  const codeForm = useForm({
    initialValues: {
      code: '',
    },
    ...liveValidation,
    validate: zod4Resolver(authTotpSchema),
  });

  const fail = (message: string) => {
    setError(message);
    shakeCard();
  };

  const goToStep = (next: View) => {
    codeForm.reset();
    setError('');
    setStep(next);
  };

  const finish = (current: ReauthenticationLevel) => {
    if (satisfiesReauthentication(current, level)) {
      onConfirmed();
    } else {
      fail(t('elements.reauthentication.error.insufficient', {}));
    }
  };

  const submit = async (data: Parameters<typeof reauthenticate>[0]) => {
    if (submitting.current) return;

    submitting.current = true;
    setLoading(true);
    setError('');

    try {
      finish(await reauthenticate(data));
    } catch (err) {
      if (passwordConfirmed && getHttpStatus(err) === 422) {
        setPasswordConfirmed(false);
        passwordForm.reset();
        setStep('password');
      }

      fail(httpErrorToHuman(err));
      codeForm.reset();
      setAttempt((current) => current + 1);
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  const doSubmitPassword = () => {
    if (secondFactorRequired && hasCode) {
      setPasswordConfirmed(true);
      goToStep(codeView);
    } else {
      submit({ password: passwordForm.values.password });
    }
  };

  const doSubmitCode = () =>
    submit({
      password: passwordConfirmed ? passwordForm.values.password : undefined,
      code: codeForm.values.code,
      method: view === 'recovery' ? undefined : view === 'totp' ? 'totp' : 'email',
    });

  const doSecurityKeyAuth = async () => {
    if (!window.navigator.credentials) {
      fail(t('elements.reauthentication.error.notSupported', {}));
      return;
    }

    setLoading(true);
    setError('');

    try {
      const options = await getReauthenticationSecurityKeyChallenge();
      const credential = await window.navigator.credentials.get(options);

      finish(await reauthenticate({ publicKeyCredential: credential as PublicKeyCredential }));
    } catch (err) {
      if (!(err instanceof DOMException)) {
        fail(httpErrorToHuman(err));
      } else if (err.name === 'NotAllowedError' || err.name === 'AbortError') {
        fail(t('elements.reauthentication.error.cancelled', {}));
      } else {
        fail(webauthnErrorMessage(err) ?? `${err.name}: ${err.message}`);
      }
    } finally {
      setLoading(false);
    }
  };

  const doSendCode = () => {
    setSendingCode(true);
    setError('');

    sendReauthenticationEmailCode()
      .then(() => {
        goToStep('email-sent');
        setResendAt(Date.now() + RESEND_CODE_COOLDOWN);
      })
      .catch((err) => fail(httpErrorToHuman(err)))
      .finally(() => setSendingCode(false));
  };

  if (!methods) {
    if (fetchedAfterMount && statusError) {
      return <ErrorState error={httpErrorToHuman(statusError)} onRetry={refetchStatus} />;
    }

    return <Spinner.Centered />;
  }

  const codeStep = view === 'totp' || view === 'email' || view === 'email-sent' || view === 'recovery';
  const redirect = encodeURIComponent(`${location.pathname}${location.search}`);

  const alternatives: { key: string; icon?: ReactNode; label: string; onClick: () => void }[] = [];

  if (hasSecurityKey && view !== 'security-key') {
    alternatives.push({
      key: 'security-key',
      icon: <FontAwesomeIcon icon={faKey} />,
      label: t('elements.reauthentication.button.useSecurityKey', {}),
      onClick: doSecurityKeyAuth,
    });
  }

  if (hasPassword && view !== 'password' && !secondFactorRequired) {
    alternatives.push({
      key: 'password',
      label: t('common.button.usePassword', {}),
      onClick: () => goToStep('password'),
    });
  }

  if ((codeStep || !secondFactorRequired) && hasTotp && view !== 'totp') {
    alternatives.push({
      key: 'totp',
      label: t('common.button.useTotp', {}),
      onClick: () => goToStep('totp'),
    });
  }

  if ((codeStep || !secondFactorRequired) && hasEmail && view !== 'email' && view !== 'email-sent') {
    alternatives.push({
      key: 'email',
      label: t('common.button.useEmail', {}),
      onClick: () => goToStep('email'),
    });
  }

  if (passwordConfirmed && codeStep && view !== 'recovery') {
    alternatives.push({
      key: 'recovery',
      label: t('common.button.useRecoveryCode', {}),
      onClick: () => goToStep('recovery'),
    });
  }

  const subtitle =
    view === 'password'
      ? secondFactorRequired && hasCode
        ? t('elements.reauthentication.step.password.full', {})
        : t('elements.reauthentication.step.password.any', {})
      : view === 'totp'
        ? t('common.twoFactor.enterTotpCode', {})
        : view === 'email-sent'
          ? t('common.twoFactor.enterEmailCode', {})
          : view
            ? t(`elements.reauthentication.step.${view === 'security-key' ? 'securityKey' : view}`, {})
            : t('elements.reauthentication.error.noMethods', {});

  const pinInput = (
    <StepItem>
      <TwoFactorCodeInput key={attempt} disabled={loading} {...codeForm.getInputProps('code')} />
    </StepItem>
  );

  const verifyButton = (
    <StepItem>
      <Button type='submit' loading={loading} disabled={!codeForm.isValid()} size='md' fullWidth>
        {t('elements.reauthentication.button.confirm', {})}
      </Button>
    </StepItem>
  );

  return (
    <div className='flex flex-col gap-(--mantine-spacing-md)'>
      <div className='flex items-center gap-3'>
        <Avatar size={48} src={user?.avatar} name={user?.username} />
        <div className='flex flex-col min-w-0'>
          <span className='font-medium truncate'>{user?.username}</span>
          <AnimatedHeight>
            <StepTransition stepKey={`subtitle:${subtitle}`} direction={direction}>
              <Text size='sm' c='dimmed'>
                {subtitle}
              </Text>
            </StepTransition>
          </AnimatedHeight>
        </div>
      </div>

      <div>
        <AnimatePresence initial={false}>
          {error && (
            <CollapsibleAlert key='error'>
              <Alert icon={faExclamationTriangle} color='red' onClose={() => setError('')} withCloseButton>
                {error}
              </Alert>
            </CollapsibleAlert>
          )}
        </AnimatePresence>

        <form
          ref={cardRef}
          onSubmit={
            view === 'password'
              ? passwordForm.onSubmit(() => doSubmitPassword())
              : codeForm.onSubmit(() => {
                  if (codeStep && view !== 'email') {
                    doSubmitCode();
                  }
                })
          }
        >
          <HiddenUsernameInput username={user?.username ?? ''} />
          <AnimatedHeight>
            <StepTransition stepKey={view ?? 'none'} direction={direction}>
              <div className='flex flex-col gap-(--mantine-spacing-md)'>
                {view === 'password' ? (
                  <>
                    <StepItem>
                      <PasswordInput
                        placeholder={t('elements.reauthentication.form.passwordPlaceholder', {})}
                        autoComplete='current-password'
                        size='md'
                        data-autofocus
                        {...passwordForm.getInputProps('password')}
                      />
                    </StepItem>
                    <StepItem>
                      <Button type='submit' loading={loading} disabled={!passwordForm.isValid()} size='md' fullWidth>
                        {t('common.button.continue', {})}
                      </Button>
                    </StepItem>
                  </>
                ) : view === 'totp' || view === 'email-sent' ? (
                  <>
                    {pinInput}
                    {verifyButton}
                    {view === 'email-sent' && (
                      <StepItem>
                        <ResendCodeButton resendAt={resendAt} loading={sendingCode} onClick={doSendCode} />
                      </StepItem>
                    )}
                  </>
                ) : view === 'email' ? (
                  <StepItem>
                    <Button onClick={doSendCode} loading={sendingCode} size='md' fullWidth>
                      {t('common.button.sendCode', {})}
                    </Button>
                  </StepItem>
                ) : view === 'recovery' ? (
                  <>
                    <StepItem>
                      <RecoveryCodeInput
                        key={attempt}
                        placeholder={t('elements.reauthentication.form.recoveryCodePlaceholder', {})}
                        {...codeForm.getInputProps('code')}
                      />
                    </StepItem>
                    {verifyButton}
                  </>
                ) : view === 'security-key' ? (
                  <StepItem>
                    <Button
                      leftSection={<FontAwesomeIcon icon={faKey} />}
                      loading={loading}
                      onClick={doSecurityKeyAuth}
                      size='md'
                      fullWidth
                    >
                      {t('elements.reauthentication.button.useSecurityKey', {})}
                    </Button>
                  </StepItem>
                ) : view === 'oauth' ? (
                  methods.oauthProviders.map((oAuthProvider) => (
                    <StepItem key={oAuthProvider.uuid}>
                      <OAuthProviderButton
                        oAuthProvider={oAuthProvider}
                        href={`/api/client/account/reauthentication/oauth/${oAuthProvider.uuid}?redirect=${redirect}`}
                        label={t('elements.reauthentication.button.continueWith', { name: oAuthProvider.name })}
                      />
                    </StepItem>
                  ))
                ) : null}

                {alternatives.length > 0 && view !== 'oauth' && (
                  <>
                    <StepItem>
                      <Divider label={t('common.divider.or', {})} labelPosition='center' />
                    </StepItem>
                    {alternatives.map((alternative) => (
                      <StepItem key={alternative.key}>
                        <Button
                          variant='light'
                          leftSection={alternative.icon}
                          disabled={loading}
                          onClick={alternative.onClick}
                          size='md'
                          fullWidth
                        >
                          {alternative.label}
                        </Button>
                      </StepItem>
                    ))}
                  </>
                )}
              </div>
            </StepTransition>
          </AnimatedHeight>
        </form>
      </div>
    </div>
  );
}

interface ReauthenticationModalProps extends ReauthenticationFlowProps {
  opened: boolean;
  onClose: () => void;
}

export default function ReauthenticationModal({ opened, level, onConfirmed, onClose }: ReauthenticationModalProps) {
  const { t } = useTranslations();

  return (
    <Modal title={t('elements.reauthentication.title', {})} opened={opened} onClose={onClose} zIndex={400}>
      <StepMotionProvider>
        <ReauthenticationFlow level={level} onConfirmed={onConfirmed} />
      </StepMotionProvider>
    </Modal>
  );
}
