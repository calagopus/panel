import { useForm } from '@mantine/form';
import { useCountdown } from '@mantine/hooks';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useMemo, useRef, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import checkpointLogin from '@/api/auth/checkpointLogin.ts';
import sendCheckpointEmailCode from '@/api/auth/sendCheckpointEmailCode.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import { Button } from '@/components/ui/button.tsx';
import { Card, CardContent } from '@/components/ui/card.tsx';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from '@/components/ui/field.tsx';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp.tsx';
import { Input } from '@/components/ui/input.tsx';
import { Spinner } from '@/components/ui/spinner.tsx';
import { RESEND_CODE_COOLDOWN } from '@/elements/auth/ResendCodeButton.tsx';
import Avatar from '@/elements/data-display/Avatar.tsx';
import HiddenUsernameInput from '@/elements/input/HiddenUsernameInput.tsx';
import { StepTransition, useShake, useStepDirection } from '@/elements/motion/StepMotion.tsx';
import { authTotpSchema } from '@/lib/schemas/auth.ts';
import { twoFactorMethod, userSchema } from '@/lib/schemas/user.ts';
import { liveValidation } from '@/plugins/form/liveValidation.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import AuthFormAlert from '../AuthFormAlert.tsx';
import { AuthAlerts, useRouteDirection } from '../AuthMotion.tsx';
import AuthPageShell from '../AuthPageShell.tsx';
import AuthWrapper from '../AuthWrapper.tsx';

const twoFactorInformationSchema = z.object({
  user: userSchema.pick({ username: true, avatar: true }),
  token: z.string().nonempty(),
  methods: z.array(twoFactorMethod),
});

const viewOrder = ['totp', 'email', 'email-sent', 'totp-recovery'] as const;

function parseTwoFactorInformation(data: string | null): z.infer<typeof twoFactorInformationSchema> | null {
  if (!data) return null;

  try {
    return twoFactorInformationSchema.parse(JSON.parse(atob(data.replaceAll('-', '+').replaceAll('_', '/'))));
  } catch (err) {
    console.error('Failed to parse checkpoint data', err);
    return null;
  }
}

export default function LoginCheckpoint() {
  const { doLogin } = useAuth();
  const { t } = useTranslations();
  const [params] = useSearchParams();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const twoFactorInformation = useMemo(() => parseTwoFactorInformation(params.get('data')), [params]);
  const [step, setStep] = useState<'totp' | 'totp-recovery' | 'email'>(() =>
    twoFactorInformation?.methods &&
    !twoFactorInformation.methods.includes('totp') &&
    twoFactorInformation.methods.includes('email')
      ? 'email'
      : 'totp',
  );
  const [sendingCode, setSendingCode] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [resendAt, setResendAt] = useState<number>();
  const [attempt, setAttempt] = useState(0);
  const [cardRef, shakeCard] = useShake();
  const submitting = useRef(false);

  const methods = twoFactorInformation?.methods ?? ['totp'];
  const hasTotp = methods.includes('totp');
  const hasEmail = methods.includes('email');

  const view = step === 'email' && codeSent ? 'email-sent' : step;
  const routeDirection = useRouteDirection();
  const direction = useStepDirection(viewOrder, view, routeDirection);
  const { count: resendCount } = useCountdown({ targetDate: resendAt });

  const form = useForm({
    initialValues: {
      code: '',
    },
    ...liveValidation,
    validate: zod4Resolver(authTotpSchema),
  });

  if (!twoFactorInformation) return <Navigate to='/auth/login' replace />;

  const goToStep = (next: typeof step) => {
    form.reset();
    setError('');
    setStep(next);
  };

  const doSendCode = () => {
    setSendingCode(true);
    setError('');

    sendCheckpointEmailCode({ confirmation_token: twoFactorInformation.token })
      .then(() => {
        form.reset();
        setCodeSent(true);
        setResendAt(Date.now() + RESEND_CODE_COOLDOWN);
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
        confirmation_token: twoFactorInformation.token,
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
      <Avatar size={56} src={twoFactorInformation.user.avatar} name={twoFactorInformation.user.username} />
      <span className='text-sm text-muted-foreground'>
        {t('pages.auth.login.step.totp.welcomeBack', {
          username: twoFactorInformation.user.username,
        })}
      </span>
    </div>
  );

  const codeError = form.errors.code;
  const pinInput = (
    <FieldSet className='gap-3'>
      <FieldLegend variant='label'>{t('common.form.authenticationCode', {})}</FieldLegend>
      <FieldDescription>
        {view === 'email-sent' ? t('common.twoFactor.enterEmailCode', {}) : t('common.twoFactor.enterTotpCode', {})}
      </FieldDescription>
      <div dir='ltr'>
        <InputOTP
          key={attempt}
          maxLength={6}
          value={form.values.code}
          onChange={(value) => form.setFieldValue('code', value)}
          onComplete={(value) => {
            if ((view !== 'email' || codeSent) && !loading) void doSubmit(value);
          }}
          pattern='^\d+$'
          inputMode='numeric'
          autoComplete='one-time-code'
          autoFocus
          disabled={loading}
          aria-label={t('common.form.authenticationCode', {})}
          aria-invalid={Boolean(codeError) || undefined}
          aria-describedby={codeError ? 'checkpoint-code-error' : undefined}
          containerClassName='justify-between'
        >
          <InputOTPGroup className='w-full justify-between'>
            {Array.from({ length: 6 }, (_, index) => (
              <InputOTPSlot
                key={index}
                index={index}
                aria-invalid={Boolean(codeError) || undefined}
                className='h-10 flex-1 sm:h-11'
              />
            ))}
          </InputOTPGroup>
        </InputOTP>
      </div>
      <FieldError id='checkpoint-code-error'>{codeError}</FieldError>
    </FieldSet>
  );

  const verifyDisabled = loading || (view === 'totp-recovery' ? !form.isValid() : form.values.code.length !== 6);
  const verifyButton = (
    <Button type='submit' disabled={verifyDisabled} className='w-full'>
      {loading && <Spinner />}
      {t('pages.auth.login.step.totp.button.verify', {})}
    </Button>
  );

  const divider = (
    <div className='[&_[data-slot=field-separator-content]]:bg-card'>
      <FieldSeparator>{t('common.divider.or', {})}</FieldSeparator>
    </div>
  );

  const totpButton = hasTotp && (
    <Button type='button' variant='outline' onClick={() => goToStep('totp')} disabled={loading} className='w-full'>
      {t('common.button.useTotp', {})}
    </Button>
  );

  const emailButton = hasEmail && (
    <Button type='button' variant='outline' onClick={() => goToStep('email')} disabled={loading} className='w-full'>
      {t('common.button.useEmail', {})}
    </Button>
  );

  const recoveryButton = (
    <Button
      type='button'
      variant='outline'
      onClick={() => goToStep('totp-recovery')}
      disabled={loading}
      className='w-full'
    >
      {t('common.button.useRecoveryCode', {})}
    </Button>
  );

  const resendLine = (
    <p className='text-center text-sm text-muted-foreground'>
      {resendCount > 0 ? (
        t('common.button.resendCodeIn', { seconds: String(Math.ceil(resendCount / 1000)) })
      ) : (
        <>
          {t('pages.auth.login.step.email.resendPrompt', {})}{' '}
          <button
            type='button'
            onClick={doSendCode}
            disabled={sendingCode}
            className='font-medium text-primary underline-offset-4 hover:underline disabled:opacity-50'
          >
            {sendingCode ? t('pages.auth.login.step.email.sending', {}) : t('common.button.resendCode', {})}
          </button>
        </>
      )}
      <span aria-live='polite' className='sr-only'>
        {resendCount === 0 ? t('pages.auth.login.step.email.resendReady', {}) : ''}
      </span>
    </p>
  );

  const recoveryInput = (() => {
    const { error: fieldError, ...props } = form.getInputProps('code');
    return (
      <Field data-invalid={Boolean(fieldError) || undefined}>
        <FieldLabel htmlFor='checkpoint-recovery'>{t('pages.auth.login.step.totpRecovery.form.label', {})}</FieldLabel>
        <Input
          id='checkpoint-recovery'
          autoComplete='off'
          autoFocus
          placeholder={t('pages.auth.login.step.totpRecovery.form.placeholder', {})}
          aria-invalid={Boolean(fieldError) || undefined}
          aria-describedby={fieldError ? 'checkpoint-recovery-error' : undefined}
          {...props}
        />
        <FieldError id='checkpoint-recovery-error'>{fieldError}</FieldError>
      </Field>
    );
  })();

  const content = (() => {
    switch (view) {
      case 'totp':
        return (
          <div className='flex flex-col gap-5'>
            {pinInput}
            {verifyButton}
            {divider}
            {emailButton}
            {recoveryButton}
          </div>
        );
      case 'totp-recovery':
        return (
          <div className='flex flex-col gap-5'>
            <FieldDescription>{t('pages.auth.login.step.totpRecovery.subtitle', {})}</FieldDescription>
            {recoveryInput}
            {verifyButton}
            {divider}
            {hasTotp ? totpButton : emailButton}
          </div>
        );
      case 'email-sent':
        return (
          <div className='flex flex-col gap-5'>
            {pinInput}
            {verifyButton}
            {resendLine}
            {divider}
            {totpButton}
            {recoveryButton}
          </div>
        );
      case 'email':
        return (
          <div className='flex flex-col gap-5'>
            <FieldDescription>{t('pages.auth.login.step.email.subtitle', {})}</FieldDescription>
            <Button type='button' onClick={doSendCode} disabled={sendingCode} className='w-full'>
              {sendingCode && <Spinner />}
              {t('common.button.sendCode', {})}
            </Button>
            {divider}
            {totpButton}
            {recoveryButton}
          </div>
        );
      default:
        return null;
    }
  })();

  return (
    <AuthWrapper layout='login01' registry={window.extensionContext.extensionRegistry.pages.auth.checkpoint.container}>
      <AuthPageShell slot='login-checkpoint' title={t('pages.auth.login.step.totp.title', {})}>
        <AuthAlerts error='' onCloseError={() => setError('')} />
        {error && <AuthFormAlert message={error} onClose={() => setError('')} />}

        <form
          data-slot='checkpoint-form'
          onSubmit={form.onSubmit(() => {
            if (step !== 'email' || codeSent) doSubmit(form.values.code);
          })}
        >
          <HiddenUsernameInput username={twoFactorInformation.user.username} />
          <div ref={cardRef}>
            <Card data-slot='checkpoint-card'>
              <CardContent>
                <div className='mb-5'>{welcome}</div>
                <StepTransition stepKey={view} direction={direction}>
                  {content}
                </StepTransition>
              </CardContent>
            </Card>
          </div>
        </form>
      </AuthPageShell>
    </AuthWrapper>
  );
}
