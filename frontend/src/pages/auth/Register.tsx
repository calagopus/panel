import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useState } from 'react';
import { NavLink } from 'react-router';
import { z } from 'zod';
import register from '@/api/auth/register.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import { PasswordInput, PasswordInputField, PasswordInputStrength } from '@/components/password-input.tsx';
import { Button } from '@/components/ui/button.tsx';
import { Card, CardContent } from '@/components/ui/card.tsx';
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field.tsx';
import { Input } from '@/components/ui/input.tsx';
import { Spinner } from '@/components/ui/spinner.tsx';
import Captcha, { useCaptcha } from '@/elements/captcha/Captcha.tsx';
import { authRegisterSchema } from '@/lib/schemas/auth.ts';
import { liveValidation } from '@/plugins/form/liveValidation.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import AuthFormAlert from './AuthFormAlert.tsx';
import AuthPageShell from './AuthPageShell.tsx';
import AuthWrapper from './AuthWrapper.tsx';

type RegisterField = 'username' | 'email' | 'nameFirst' | 'nameLast';

export default function Register() {
  const { doLogin } = useAuth();
  const { t, language } = useTranslations();
  const settings = useGlobalStore((state) => state.settings);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const captcha = useCaptcha();

  const form = useForm<z.infer<typeof authRegisterSchema>>({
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

  const submit = async () => {
    setLoading(true);
    setError('');
    try {
      const token = await captcha.getToken();
      const response = await register({ ...authRegisterSchema.parse(form.values), language, captcha: token });
      doLogin(response.user!);
    } catch (err) {
      setError(httpErrorToHuman(err));
    }
    setLoading(false);
  };

  const inputProps = (field: RegisterField) => {
    const { error: fieldError, ...props } = form.getInputProps(field);
    return { ...props, 'aria-invalid': Boolean(fieldError) || undefined };
  };

  const passwordField = form.getInputProps('password');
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

  return (
    <AuthWrapper layout='login01' registry={window.extensionContext.extensionRegistry.pages.auth.register.container}>
      <AuthPageShell
        slot='register'
        title={t('pages.auth.register.heading', {})}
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
            variant='default'
            message={t('pages.auth.alert.urlMismatch', {
              appUrl: settings.app.url,
              currentUrl: window.location.origin,
            }).md()}
          />
        )}
        {error && <AuthFormAlert message={error} onClose={() => setError('')} />}

        <Card data-slot='register-card'>
          <CardContent>
            <form
              data-slot='register-form'
              noValidate
              onSubmit={form.onSubmit(() => {
                if (captcha.isValid) submit();
              })}
            >
              <FieldGroup className='gap-5'>
                <Field data-invalid={Boolean(form.errors.username) || undefined}>
                  <FieldLabel htmlFor='register01-username'>{t('common.form.username', {})}</FieldLabel>
                  <Input
                    id='register01-username'
                    autoComplete='username'
                    autoFocus
                    placeholder={t('pages.auth.register.form.usernamePlaceholder', {})}
                    aria-describedby={form.errors.username ? 'register01-username-error' : 'register01-username-hint'}
                    {...inputProps('username')}
                  />
                  {form.errors.username ? (
                    <FieldError id='register01-username-error'>{form.errors.username}</FieldError>
                  ) : (
                    <FieldDescription id='register01-username-hint'>
                      {t('common.form.rule.username', {})}
                    </FieldDescription>
                  )}
                </Field>

                <Field data-invalid={Boolean(form.errors.email) || undefined}>
                  <FieldLabel htmlFor='register01-email'>{t('common.form.email', {})}</FieldLabel>
                  <Input
                    id='register01-email'
                    type='email'
                    autoComplete='email'
                    placeholder={t('pages.auth.register.form.emailPlaceholder', {})}
                    aria-describedby={form.errors.email ? 'register01-email-error' : undefined}
                    {...inputProps('email')}
                  />
                  <FieldError id='register01-email-error'>{form.errors.email}</FieldError>
                </Field>

                <Field data-invalid={Boolean(form.errors.nameFirst) || undefined}>
                  <FieldLabel htmlFor='register01-first-name'>{t('common.form.firstName', {})}</FieldLabel>
                  <Input
                    id='register01-first-name'
                    autoComplete='given-name'
                    placeholder={t('pages.auth.register.form.firstNamePlaceholder', {})}
                    aria-describedby={form.errors.nameFirst ? 'register01-first-name-error' : undefined}
                    {...inputProps('nameFirst')}
                  />
                  <FieldError id='register01-first-name-error'>{form.errors.nameFirst}</FieldError>
                </Field>

                <Field data-invalid={Boolean(form.errors.nameLast) || undefined}>
                  <FieldLabel htmlFor='register01-last-name'>{t('common.form.lastName', {})}</FieldLabel>
                  <Input
                    id='register01-last-name'
                    autoComplete='family-name'
                    placeholder={t('pages.auth.register.form.lastNamePlaceholder', {})}
                    aria-describedby={form.errors.nameLast ? 'register01-last-name-error' : undefined}
                    {...inputProps('nameLast')}
                  />
                  <FieldError id='register01-last-name-error'>{form.errors.nameLast}</FieldError>
                </Field>

                <Field data-invalid={Boolean(passwordError) || undefined}>
                  <FieldLabel htmlFor='register01-password'>{t('common.form.password', {})}</FieldLabel>
                  <PasswordInput
                    id='register01-password'
                    value={passwordValue}
                    disabled={loading}
                    onValueChange={(value) => form.setFieldValue('password', value)}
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

                <Button type='submit' disabled={loading || !form.isValid() || !captcha.isValid} className='w-full'>
                  {loading && <Spinner />}
                  {t('pages.auth.register.button.register', {})}
                </Button>
              </FieldGroup>
            </form>
          </CardContent>
        </Card>

        <Captcha {...captcha.props} />
      </AuthPageShell>
    </AuthWrapper>
  );
}
