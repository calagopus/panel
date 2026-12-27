import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useState } from 'react';
import { NavLink } from 'react-router';
import { z } from 'zod';
import forgotPassword from '@/api/auth/forgotPassword.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import { Button } from '@/components/ui/button.tsx';
import { Card, CardContent } from '@/components/ui/card.tsx';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field.tsx';
import { Input } from '@/components/ui/input.tsx';
import { Spinner } from '@/components/ui/spinner.tsx';
import Captcha, { useCaptcha } from '@/elements/captcha/Captcha.tsx';
import { authForgotPasswordSchema } from '@/lib/schemas/auth.ts';
import { liveValidation } from '@/plugins/form/liveValidation.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import AuthFormAlert from './AuthFormAlert.tsx';
import AuthPageShell from './AuthPageShell.tsx';
import AuthWrapper from './AuthWrapper.tsx';

export default function ForgotPassword() {
  const { t } = useTranslations();
  const settings = useGlobalStore((state) => state.settings);

  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [requested, setRequested] = useState(false);
  const [resendSent, setResendSent] = useState(false);
  const captcha = useCaptcha();

  const form = useForm<z.infer<typeof authForgotPasswordSchema>>({
    initialValues: {
      email: '',
    },
    ...liveValidation,
    validate: zod4Resolver(authForgotPasswordSchema),
  });

  const submit = async (resend = false) => {
    if (loading || resending) return;

    if (resend) setResending(true);
    else setLoading(true);
    setError('');

    try {
      const token = await captcha.getToken();
      await forgotPassword(form.values, token);
      setRequested(true);
      if (resend) setResendSent(true);
      else {
        setResendSent(false);
        setSuccess(t('pages.auth.forgotPassword.sentTo', { email: form.values.email }));
      }
    } catch (err) {
      setError(httpErrorToHuman(err));
    } finally {
      setLoading(false);
      setResending(false);
    }
  };

  const { error: emailError, ...emailInputProps } = form.getInputProps('email');
  const urlMismatch = ![settings.app.url, ...settings.app.additionalUrls].includes(window.location.origin);

  return (
    <AuthWrapper
      layout='login01'
      registry={window.extensionContext.extensionRegistry.pages.auth.forgotPassword.container}
    >
      <AuthPageShell
        slot='forgot-password'
        title={requested ? t('pages.auth.forgotPassword.checkEmail', {}) : t('pages.auth.forgotPassword.heading', {})}
        footer={
          !requested && (
            <p className='text-center text-sm text-muted-foreground'>
              <NavLink to='/auth/login' className='font-medium text-primary underline-offset-4 hover:underline'>
                {t('pages.auth.forgotPassword.button.backToLogin', {})}
              </NavLink>
            </p>
          )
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

        {requested ? (
          <>
            <Card data-slot='forgot-password-card'>
              <CardContent>
                <div role='status' className='flex flex-col gap-6'>
                  <p className='text-sm text-muted-foreground'>{success}</p>
                  <Button asChild className='w-full'>
                    <NavLink to='/auth/login'>{t('pages.auth.forgotPassword.button.backToLogin', {})}</NavLink>
                  </Button>
                </div>
              </CardContent>
            </Card>

            <p className='text-center text-sm text-muted-foreground'>
              {resending ? (
                <span role='status'>{t('pages.auth.forgotPassword.sending', {})}</span>
              ) : resendSent ? (
                <span role='status'>{t('pages.auth.forgotPassword.resent', {})}</span>
              ) : (
                <>
                  {t('pages.auth.forgotPassword.didntReceive', {})}{' '}
                  <button
                    type='button'
                    onClick={() => submit(true)}
                    disabled={!captcha.isValid}
                    className='font-medium text-primary underline-offset-4 hover:underline disabled:opacity-50'
                  >
                    {t('pages.auth.forgotPassword.button.resend', {})}
                  </button>
                </>
              )}
            </p>
          </>
        ) : (
          <Card data-slot='forgot-password-card'>
            <CardContent>
              <form
                data-slot='forgot-password-form'
                noValidate
                onSubmit={form.onSubmit(() => {
                  if (captcha.isValid && !requested) submit();
                })}
              >
                <FieldGroup className='gap-5'>
                  <Field data-invalid={Boolean(emailError) || undefined}>
                    <FieldLabel htmlFor='forgot01-email'>{t('common.form.email', {})}</FieldLabel>
                    <FieldDescription>{t('pages.auth.forgotPassword.subtitle', {})}</FieldDescription>
                    <Input
                      id='forgot01-email'
                      type='email'
                      autoComplete='email'
                      autoFocus
                      placeholder={t('pages.auth.forgotPassword.form.emailPlaceholder', {})}
                      aria-invalid={Boolean(emailError) || undefined}
                      aria-describedby={emailError ? 'forgot01-email-error' : undefined}
                      {...emailInputProps}
                    />
                    <FieldError id='forgot01-email-error'>{emailError}</FieldError>
                  </Field>

                  <Button type='submit' disabled={loading || !form.isValid() || !captcha.isValid} className='w-full'>
                    {loading && <Spinner />}
                    {loading
                      ? t('pages.auth.forgotPassword.sending', {})
                      : t('pages.auth.forgotPassword.button.request', {})}
                  </Button>
                </FieldGroup>
              </form>
            </CardContent>
          </Card>
        )}

        <Captcha {...captcha.props} />
      </AuthPageShell>
    </AuthWrapper>
  );
}
