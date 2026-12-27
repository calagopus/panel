import { useForm } from '@mantine/form';
import { useCountdown } from '@mantine/hooks';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useRef, useState } from 'react';
import { NavLink } from 'react-router';
import { z } from 'zod';
import register from '@/api/auth/register.ts';
import requestRegistrationCode from '@/api/auth/requestRegistrationCode.ts';
import verifyRegistrationEmail from '@/api/auth/verifyRegistrationEmail.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import { PasswordInput, PasswordInputField, PasswordInputStrength } from '@/components/password-input.tsx';
import { Button } from '@/components/ui/button.tsx';
import { Card, CardContent } from '@/components/ui/card.tsx';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field.tsx';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp.tsx';
import { Input } from '@/components/ui/input.tsx';
import { Spinner } from '@/components/ui/spinner.tsx';
import { RESEND_CODE_COOLDOWN } from '@/elements/auth/ResendCodeButton.tsx';
import Captcha, { useCaptcha } from '@/elements/captcha/Captcha.tsx';
import { authRegisterSchema } from '@/lib/schemas/auth.ts';
import { liveValidation } from '@/plugins/form/liveValidation.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import AuthFormAlert from './AuthFormAlert.tsx';
import AuthPageShell from './AuthPageShell.tsx';
import AuthWrapper from './AuthWrapper.tsx';

type RegisterStep = 'email' | 'code' | 'details';
type RegisterField = 'username' | 'nameFirst' | 'nameLast';

const emailSchema = authRegisterSchema.pick({ email: true });

export default function Register() {
  const { doLogin } = useAuth();
  const { t, language } = useTranslations();
  const settings = useGlobalStore((state) => state.settings);
  const emailVerificationAvailable = settings.app.emailVerificationAvailable ?? true;

  const [step, setStep] = useState<RegisterStep>('email');
  const [email, setEmail] = useState('');
  const [registrationToken, setRegistrationToken] = useState('');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [resendAt, setResendAt] = useState<number>();
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const captcha = useCaptcha();
  const submittingCode = useRef(false);
  const { count: resendCount } = useCountdown({ targetDate: resendAt });

  const emailForm = useForm<z.infer<typeof emailSchema>>({
    initialValues: { email: '' },
    ...liveValidation,
    validate: zod4Resolver(emailSchema),
  });

  const detailsForm = useForm<z.infer<typeof authRegisterSchema>>({
    initialValues: {
      username: '',
      email: '',
      nameFirst: '',
      nameLast: '',
      password: '',
    },
    ...liveValidation,
    validate: zod4Resolver(authRegisterSchema),
  });

  const requestCode = async (address: string, resend = false) => {
    if (loading || resending || !captcha.isValid) return;

    if (resend) setResending(true);
    else setLoading(true);
    setError('');

    try {
      const token = await captcha.getToken();
      await requestRegistrationCode({ email: address, language, captcha: token });
      setEmail(address);
      detailsForm.setFieldValue('email', address);
      setCode('');
      setCodeError('');
      setAttempt((current) => current + 1);
      setResendAt(Date.now() + RESEND_CODE_COOLDOWN);
      if (!resend) setStep('code');
    } catch (err) {
      setError(httpErrorToHuman(err));
    } finally {
      setLoading(false);
      setResending(false);
    }
  };

  const verifyCode = async (value: string) => {
    if (submittingCode.current || loading || value.length !== 6) return;

    submittingCode.current = true;
    setLoading(true);
    setError('');
    setCodeError('');

    try {
      const response = await verifyRegistrationEmail({ email, code: value });
      setRegistrationToken(response.registrationToken);
      detailsForm.setFieldValue('email', email);
      setCode('');
      setStep('details');
    } catch (err) {
      setCodeError(httpErrorToHuman(err));
      setCode('');
      setAttempt((current) => current + 1);
    } finally {
      submittingCode.current = false;
      setLoading(false);
    }
  };

  const completeRegistration = async (values: z.infer<typeof authRegisterSchema>) => {
    if ((emailVerificationAvailable && !registrationToken) || !captcha.isValid) return;

    setLoading(true);
    setError('');

    try {
      const token = await captcha.getToken();
      const response = await register({
        ...authRegisterSchema.parse({
          ...values,
          email: emailVerificationAvailable ? email : values.email,
        }),
        language,
        captcha: token,
        registrationToken: emailVerificationAvailable ? registrationToken : undefined,
      });
      doLogin(response.user!);
    } catch (err) {
      setError(httpErrorToHuman(err));
    } finally {
      setLoading(false);
    }
  };

  const goToEmail = () => {
    setStep('email');
    setRegistrationToken('');
    setCode('');
    setCodeError('');
    setError('');
    setResendAt(undefined);
    emailForm.setFieldValue('email', email);
  };

  const goToCode = () => {
    setStep('code');
    setRegistrationToken('');
    setCode('');
    setCodeError('');
    setError('');
  };

  const inputProps = (field: RegisterField) => {
    const { error: fieldError, ...props } = detailsForm.getInputProps(field);
    return { ...props, 'aria-invalid': Boolean(fieldError) || undefined };
  };

  const passwordField = detailsForm.getInputProps('password');
  const passwordError = passwordField.error;
  const passwordValue = passwordField.value;

  const strengthLabels = [
    t('common.form.passwordStrengthLabels.weak', {}),
    t('common.form.passwordStrengthLabels.weak', {}),
    t('common.form.passwordStrengthLabels.fair', {}),
    t('common.form.passwordStrengthLabels.good', {}),
    t('common.form.passwordStrengthLabels.strong', {}),
  ];
  const strengthHints = [
    t('common.form.passwordStrengthHints.weak', {}),
    t('common.form.passwordStrengthHints.weakLong', {}),
    t('common.form.passwordStrengthHints.fair', {}),
    t('common.form.passwordStrengthHints.good', {}),
    t('common.form.passwordStrengthHints.strong', {}),
  ];

  const urlMismatch = ![settings.app.url, ...settings.app.additionalUrls].includes(window.location.origin);
  const visibleStep = emailVerificationAvailable ? step : 'details';
  const title = visibleStep === 'code' ? t('pages.auth.register.checkEmail', {}) : t('pages.auth.register.heading', {});

  return (
    <AuthWrapper layout='login01' registry={window.extensionContext.extensionRegistry.pages.auth.register.container}>
      <AuthPageShell
        slot='register'
        title={title}
        footer={
          <p className='text-center text-sm text-muted-foreground'>
            {t('pages.auth.register.alreadyHaveAccount', {})}{' '}
            <NavLink to='/auth/login' className='font-medium text-primary underline-offset-4 hover:underline'>
              {t('pages.auth.button.login', {})}
            </NavLink>
          </p>
        }
      >
        {urlMismatch && (
          <AuthFormAlert
            variant='warning'
            title={t('common.alert.warning', {})}
            message={t('pages.auth.alert.urlMismatch', {
              appUrl: settings.app.url,
              currentUrl: window.location.origin,
            }).md()}
          />
        )}
        {error && <AuthFormAlert message={error} onClose={() => setError('')} />}

        <Card data-slot='register-card'>
          <CardContent>
            {visibleStep === 'email' && (
              <form
                data-slot='register-email-form'
                noValidate
                onSubmit={emailForm.onSubmit(({ email: address }) => {
                  if (captcha.isValid) void requestCode(address);
                })}
              >
                <FieldGroup className='gap-5'>
                  <Field data-invalid={Boolean(emailForm.errors.email) || undefined}>
                    <FieldLabel htmlFor='register01-email'>{t('common.form.email', {})}</FieldLabel>
                    <FieldDescription>{t('pages.auth.register.emailSubtitle', {})}</FieldDescription>
                    <Input
                      id='register01-email'
                      type='email'
                      autoComplete='email'
                      autoFocus
                      placeholder={t('pages.auth.register.form.emailPlaceholder', {})}
                      aria-invalid={Boolean(emailForm.errors.email) || undefined}
                      aria-describedby={emailForm.errors.email ? 'register01-email-error' : undefined}
                      {...emailForm.getInputProps('email')}
                    />
                    <FieldError id='register01-email-error'>{emailForm.errors.email}</FieldError>
                  </Field>

                  <Button
                    type='submit'
                    disabled={loading || !emailForm.isValid() || !captcha.isValid}
                    className='w-full'
                  >
                    {loading && <Spinner />}
                    {t('common.button.sendCode', {})}
                  </Button>
                </FieldGroup>
              </form>
            )}

            {visibleStep === 'code' && (
              <form
                data-slot='register-code-form'
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  void verifyCode(code);
                }}
              >
                <FieldGroup className='gap-5'>
                  <div className='text-sm text-muted-foreground'>{t('pages.auth.register.sentTo', { email })}</div>

                  <Field data-invalid={Boolean(codeError) || undefined}>
                    <FieldLabel htmlFor='register01-code'>{t('common.form.authenticationCode', {})}</FieldLabel>
                    <FieldDescription>{t('pages.auth.register.codeSubtitle', {})}</FieldDescription>
                    <div dir='ltr'>
                      <InputOTP
                        key={attempt}
                        id='register01-code'
                        maxLength={6}
                        value={code}
                        onChange={(value) => {
                          setCode(value);
                          setCodeError('');
                        }}
                        onComplete={(value) => void verifyCode(value)}
                        pattern='^\d+$'
                        inputMode='numeric'
                        autoComplete='one-time-code'
                        autoFocus
                        disabled={loading}
                        aria-label={t('common.form.authenticationCode', {})}
                        aria-invalid={Boolean(codeError) || undefined}
                        aria-describedby={codeError ? 'register01-code-error' : undefined}
                        containerClassName='justify-between'
                      >
                        <InputOTPGroup className='w-full justify-between'>
                          {Array.from({ length: 6 }, (_, index) => (
                            <InputOTPSlot key={index} index={index} className='h-10 flex-1 sm:h-11' />
                          ))}
                        </InputOTPGroup>
                      </InputOTP>
                    </div>
                    <FieldError id='register01-code-error'>{codeError}</FieldError>
                  </Field>

                  <Button type='submit' disabled={loading || code.length !== 6} className='w-full'>
                    {loading && <Spinner />}
                    {t('common.button.verify', {})}
                  </Button>

                  <Button type='button' variant='ghost' disabled={loading} onClick={goToEmail} className='w-full'>
                    {t('common.button.back', {})}
                  </Button>

                  <p className='text-center text-sm text-muted-foreground'>
                    {resendCount > 0 ? (
                      t('common.button.resendCodeIn', { seconds: String(Math.ceil(resendCount / 1000)) })
                    ) : (
                      <>
                        {t('pages.auth.login.step.email.resendPrompt', {})}{' '}
                        <button
                          type='button'
                          onClick={() => void requestCode(email, true)}
                          disabled={resending || loading || !captcha.isValid}
                          className='font-medium text-primary underline-offset-4 hover:underline disabled:opacity-50'
                        >
                          {resending ? t('pages.auth.login.step.email.sending', {}) : t('common.button.resendCode', {})}
                        </button>
                      </>
                    )}
                  </p>
                </FieldGroup>
              </form>
            )}

            {visibleStep === 'details' && (
              <form
                data-slot='register-form'
                noValidate
                onSubmit={detailsForm.onSubmit((values) => {
                  if (captcha.isValid) void completeRegistration(values);
                })}
              >
                <FieldGroup className='gap-5'>
                  {emailVerificationAvailable ? (
                    <div className='rounded-md border bg-background px-3 py-2 text-sm'>
                      <div className='text-muted-foreground'>{t('common.form.email', {})}</div>
                      <div dir='ltr' className='truncate font-medium'>
                        {email}
                      </div>
                      <div className='mt-1 text-xs text-muted-foreground'>
                        {t('pages.auth.register.verifiedEmail', {})}
                      </div>
                    </div>
                  ) : (
                    <Field data-invalid={Boolean(detailsForm.errors.email) || undefined}>
                      <FieldLabel htmlFor='register01-email'>{t('common.form.email', {})}</FieldLabel>
                      <FieldDescription>{t('pages.auth.register.emailVerificationUnavailable', {})}</FieldDescription>
                      <Input
                        id='register01-email'
                        type='email'
                        autoComplete='email'
                        autoFocus
                        placeholder={t('pages.auth.register.form.emailPlaceholder', {})}
                        aria-invalid={Boolean(detailsForm.errors.email) || undefined}
                        {...detailsForm.getInputProps('email')}
                      />
                      <FieldError>{detailsForm.errors.email}</FieldError>
                    </Field>
                  )}

                  <Field data-invalid={Boolean(detailsForm.errors.username) || undefined}>
                    <FieldLabel htmlFor='register01-username'>{t('common.form.username', {})}</FieldLabel>
                    <Input
                      id='register01-username'
                      autoComplete='username'
                      autoFocus
                      placeholder={t('pages.auth.register.form.usernamePlaceholder', {})}
                      aria-describedby={
                        detailsForm.errors.username ? 'register01-username-error' : 'register01-username-hint'
                      }
                      {...inputProps('username')}
                    />
                    {detailsForm.errors.username ? (
                      <FieldError id='register01-username-error'>{detailsForm.errors.username}</FieldError>
                    ) : (
                      <FieldDescription id='register01-username-hint'>
                        {t('common.form.rule.username', {})}
                      </FieldDescription>
                    )}
                  </Field>

                  <Field data-invalid={Boolean(detailsForm.errors.nameFirst) || undefined}>
                    <FieldLabel htmlFor='register01-first-name'>{t('common.form.firstName', {})}</FieldLabel>
                    <Input
                      id='register01-first-name'
                      autoComplete='given-name'
                      placeholder={t('pages.auth.register.form.firstNamePlaceholder', {})}
                      aria-describedby={detailsForm.errors.nameFirst ? 'register01-first-name-error' : undefined}
                      {...inputProps('nameFirst')}
                    />
                    <FieldError id='register01-first-name-error'>{detailsForm.errors.nameFirst}</FieldError>
                  </Field>

                  <Field data-invalid={Boolean(detailsForm.errors.nameLast) || undefined}>
                    <FieldLabel htmlFor='register01-last-name'>{t('common.form.lastName', {})}</FieldLabel>
                    <Input
                      id='register01-last-name'
                      autoComplete='family-name'
                      placeholder={t('pages.auth.register.form.lastNamePlaceholder', {})}
                      aria-describedby={detailsForm.errors.nameLast ? 'register01-last-name-error' : undefined}
                      {...inputProps('nameLast')}
                    />
                    <FieldError id='register01-last-name-error'>{detailsForm.errors.nameLast}</FieldError>
                  </Field>

                  <Field data-invalid={Boolean(passwordError) || undefined}>
                    <FieldLabel htmlFor='register01-password'>{t('common.form.password', {})}</FieldLabel>
                    <PasswordInput
                      id='register01-password'
                      value={passwordValue}
                      disabled={loading}
                      onValueChange={(value) => detailsForm.setFieldValue('password', value)}
                    >
                      <PasswordInputField
                        name='password'
                        onBlur={passwordField.onBlur}
                        autoComplete='new-password'
                        minLength={8}
                        toggleLabel={{
                          show: t('common.form.showPassword', {}),
                          hide: t('common.form.hidePassword', {}),
                        }}
                        aria-invalid={Boolean(passwordError) || undefined}
                        aria-describedby={passwordError ? 'register01-password-error' : 'register01-password-hint'}
                      />
                      <PasswordInputStrength
                        label={t('common.form.passwordStrength', {})}
                        labels={strengthLabels}
                        hints={strengthHints}
                      />
                    </PasswordInput>
                    {passwordError ? (
                      <FieldError id='register01-password-error'>{passwordError}</FieldError>
                    ) : (
                      <FieldDescription id='register01-password-hint'>
                        {t('pages.auth.register.form.passwordHint', {})}
                      </FieldDescription>
                    )}
                  </Field>

                  <Button
                    type='submit'
                    disabled={
                      loading ||
                      !detailsForm.isValid() ||
                      !captcha.isValid ||
                      (emailVerificationAvailable && !registrationToken)
                    }
                    className='w-full'
                  >
                    {loading && <Spinner />}
                    {t('pages.auth.register.button.register', {})}
                  </Button>
                  {emailVerificationAvailable && (
                    <Button type='button' variant='ghost' disabled={loading} onClick={goToCode} className='w-full'>
                      {t('common.button.back', {})}
                    </Button>
                  )}
                </FieldGroup>
              </form>
            )}
          </CardContent>
        </Card>

        <Captcha {...captcha.props} />
      </AuthPageShell>
    </AuthWrapper>
  );
}
