import { faKey } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import checkpointLogin from '@/api/auth/checkpointLogin.ts';
import sendCheckpointEmailCode from '@/api/auth/sendCheckpointEmailCode.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import Button from '@/elements/buttons/Button.tsx';
import Avatar from '@/elements/data-display/Avatar.tsx';
import HiddenUsernameInput from '@/elements/input/HiddenUsernameInput.tsx';
import PinInput from '@/elements/input/PinInput.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Center from '@/elements/layout/Center.tsx';
import Divider from '@/elements/layout/Divider.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Text from '@/elements/typography/Text.tsx';
import { authTotpSchema } from '@/lib/schemas/auth.ts';
import { type twoFactorMethod, userSchema } from '@/lib/schemas/user.ts';
import { liveValidation } from '@/plugins/form/liveValidation.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { AuthAlerts, StepCard, StepHeader, StepItem, useShake, useStepDirection } from '../AuthMotion.tsx';
import AuthWrapper from '../AuthWrapper.tsx';

interface TwoFactorInformation {
  user: z.infer<typeof userSchema>;
  token: string;
  methods: z.infer<typeof twoFactorMethod>[];
}

const viewOrder = ['totp', 'email', 'email-sent', 'totp-recovery'] as const;

function parseTwoFactorInformation(data: string | null): TwoFactorInformation | null | 'invalid' {
  if (!data) return null;

  try {
    return JSON.parse(atob(data.replaceAll('-', '+').replaceAll('_', '/')));
  } catch (err) {
    console.error('Failed to parse checkpoint data', err);
    return 'invalid';
  }
}

export default function LoginCheckpoint() {
  const { doLogin } = useAuth();
  const { t } = useTranslations();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const parsedInformation = useMemo(() => parseTwoFactorInformation(params.get('data')), [params]);
  const twoFactorInformation = parsedInformation === 'invalid' ? null : parsedInformation;
  const [step, setStep] = useState<'totp' | 'totp-recovery' | 'email'>(() =>
    twoFactorInformation?.methods &&
    !twoFactorInformation.methods.includes('totp') &&
    twoFactorInformation.methods.includes('email')
      ? 'email'
      : 'totp',
  );
  const [sendingCode, setSendingCode] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [cardRef, shakeCard] = useShake();
  const submitting = useRef(false);

  const methods = twoFactorInformation?.methods ?? ['totp'];
  const hasTotp = methods.includes('totp');
  const hasEmail = methods.includes('email');

  const view = step === 'email' && codeSent ? 'email-sent' : step;
  const direction = useStepDirection(viewOrder, view);

  useEffect(() => {
    if (parsedInformation === 'invalid') navigate('/auth/login');
  }, [parsedInformation, navigate]);

  useEffect(() => {
    if (resendCooldown <= 0) return;

    const timer = setTimeout(() => setResendCooldown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const form = useForm({
    initialValues: {
      code: '',
    },
    ...liveValidation,
    validate: zod4Resolver(authTotpSchema),
  });

  const goToStep = (next: typeof step) => {
    form.reset();
    setError('');
    setStep(next);
  };

  const doSendCode = () => {
    setSendingCode(true);
    setError('');

    sendCheckpointEmailCode({ confirmation_token: twoFactorInformation?.token ?? '' })
      .then(() => {
        setCodeSent(true);
        setResendCooldown(60);
      })
      .catch((msg) => {
        setError(httpErrorToHuman(msg));
        shakeCard();
      })
      .finally(() => setSendingCode(false));
  };

  const doSubmit = async (code: string) => {
    if (submitting.current) return;

    submitting.current = true;
    setLoading(true);
    setError('');

    try {
      const response = await checkpointLogin({
        code,
        method: step === 'totp-recovery' ? undefined : step,
        confirmation_token: twoFactorInformation?.token ?? '',
      });

      doLogin(response.user);
    } catch (msg) {
      setError(httpErrorToHuman(msg));
      shakeCard();
      form.reset();
      setAttempt((current) => current + 1);
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  const welcome = (
    <div className='flex items-center gap-3'>
      <Avatar size={56} src={twoFactorInformation?.user.avatar} name={twoFactorInformation?.user.username} />
      <span className='text-(--mantine-color-dimmed)'>
        {t('pages.auth.login.step.totp.welcomeBack', {
          username: twoFactorInformation?.user.username ?? '',
        })}
      </span>
    </div>
  );

  const pinInput = (
    <StepItem>
      <Center>
        <PinInput
          key={attempt}
          length={6}
          placeholder='0'
          size='md'
          type='number'
          oneTimeCode
          autoFocus
          disabled={loading}
          {...form.getInputProps('code')}
        />
      </Center>
    </StepItem>
  );

  const verifyButton = (
    <StepItem>
      <Button type='submit' loading={loading} disabled={!form.isValid()} size='md' fullWidth>
        {t('pages.auth.login.step.totp.button.verify', {})}
      </Button>
    </StepItem>
  );

  const divider = (
    <StepItem>
      <Divider label={t('common.divider.or', {})} labelPosition='center' />
    </StepItem>
  );

  const totpButton = hasTotp && (
    <StepItem>
      <Button variant='light' onClick={() => goToStep('totp')} size='md' fullWidth>
        {t('pages.auth.login.step.totp.button.useTotp', {})}
      </Button>
    </StepItem>
  );

  const emailButton = hasEmail && (
    <StepItem>
      <Button variant='light' onClick={() => goToStep('email')} size='md' fullWidth>
        {t('pages.auth.login.step.email.button.useEmail', {})}
      </Button>
    </StepItem>
  );

  const recoveryButton = (
    <StepItem>
      <Button variant='light' onClick={() => goToStep('totp-recovery')} size='md' fullWidth>
        {t('pages.auth.login.step.totp.button.useRecoveryCode', {})}
      </Button>
    </StepItem>
  );

  const stepClassName = 'flex flex-col gap-(--mantine-spacing-md)';

  return (
    <AuthWrapper registry={window.extensionContext.extensionRegistry.pages.auth.checkpoint.container}>
      <AuthAlerts error={error} onCloseError={() => setError('')} />

      <form
        className='w-full'
        onSubmit={form.onSubmit(() => {
          if (step !== 'email' || codeSent) {
            doSubmit(form.values.code);
          }
        })}
      >
        <HiddenUsernameInput username={twoFactorInformation?.user.username ?? ''} />
        <Stack>
          <StepHeader
            stepKey={view === 'totp-recovery' ? view : 'checkpoint'}
            direction={direction}
            title={t('pages.auth.login.step.totp.title', {})}
            subtitle={view === 'totp-recovery' ? t('pages.auth.login.step.totpRecovery.subtitle', {}) : undefined}
          />

          <div ref={cardRef}>
            <StepCard stepKey={view} direction={direction} lead={welcome}>
              {view === 'totp' ? (
                <div className={stepClassName}>
                  <StepItem>
                    <Text c='dimmed'>{t('pages.auth.login.step.totp.enterCode', {})}</Text>
                  </StepItem>
                  {pinInput}
                  {verifyButton}
                  {divider}
                  {emailButton}
                  {recoveryButton}
                </div>
              ) : view === 'totp-recovery' ? (
                <div className={stepClassName}>
                  <StepItem>
                    <TextInput
                      key={attempt}
                      label={t('pages.auth.login.step.totpRecovery.form.label', {})}
                      placeholder={t('pages.auth.login.step.totpRecovery.form.placeholder', {})}
                      autoComplete='off'
                      leftSection={<FontAwesomeIcon icon={faKey} />}
                      size='md'
                      autoFocus
                      {...form.getInputProps('code')}
                    />
                  </StepItem>
                  {verifyButton}
                  {divider}
                  {hasTotp ? totpButton : emailButton}
                </div>
              ) : view === 'email-sent' ? (
                <div className={stepClassName}>
                  <StepItem>
                    <Text c='dimmed'>{t('pages.auth.login.step.email.enterCode', {})}</Text>
                  </StepItem>
                  {pinInput}
                  {verifyButton}
                  <StepItem>
                    <Button
                      variant='subtle'
                      onClick={doSendCode}
                      loading={sendingCode}
                      disabled={resendCooldown > 0}
                      size='md'
                      fullWidth
                    >
                      {resendCooldown > 0
                        ? t('pages.auth.login.step.email.button.resendIn', {
                            seconds: String(resendCooldown),
                          })
                        : t('pages.auth.login.step.email.button.resend', {})}
                    </Button>
                  </StepItem>
                  {divider}
                  {totpButton}
                  {recoveryButton}
                </div>
              ) : view === 'email' ? (
                <div className={stepClassName}>
                  <StepItem>
                    <Text c='dimmed'>{t('pages.auth.login.step.email.subtitle', {})}</Text>
                  </StepItem>
                  <StepItem>
                    <Button onClick={doSendCode} loading={sendingCode} size='md' fullWidth>
                      {t('pages.auth.login.step.email.button.sendCode', {})}
                    </Button>
                  </StepItem>
                  {divider}
                  {totpButton}
                  {recoveryButton}
                </div>
              ) : null}
            </StepCard>
          </div>
        </Stack>
      </form>
    </AuthWrapper>
  );
}
