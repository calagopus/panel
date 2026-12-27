// Login 01 layout from Hirael (MIT), Mohammad Shehadeh.
// https://github.com/MohammadShehadeh/hirael
// Adapted to use Regex branding and the panel's existing authentication APIs.

import '@fontsource-variable/outfit';
import { faFingerprint } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useComputedColorScheme } from '@mantine/core';
import { CircleAlert, KeyRound } from 'lucide-react';
import * as React from 'react';
import { NavLink, useNavigate, useSearchParams } from 'react-router';
import getDiscoverableSecurityKeyChallenge from '@/api/auth/getDiscoverableSecurityKeyChallenge.ts';
import getOAuthProviders from '@/api/auth/getOAuthProviders.ts';
import getSecurityKeys from '@/api/auth/getSecurityKeys.ts';
import login from '@/api/auth/login.ts';
import postDiscoverableSecurityKeyChallenge from '@/api/auth/postDiscoverableSecurityKeyChallenge.ts';
import postSecurityKeyChallenge from '@/api/auth/postSecurityKeyChallenge.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import { PasswordInput, PasswordInputField } from '@/components/password-input.tsx';
import { Alert, AlertTitle } from '@/components/ui/alert.tsx';
import { Button } from '@/components/ui/button.tsx';
import { Card, CardContent } from '@/components/ui/card.tsx';
import { Field, FieldError, FieldGroup, FieldLabel, FieldSeparator } from '@/components/ui/field.tsx';
import { Input } from '@/components/ui/input.tsx';
import { Spinner } from '@/components/ui/spinner.tsx';
import Captcha, { useCaptcha } from '@/elements/captcha/Captcha.tsx';
import { webauthnErrorMessage } from '@/lib/auth/webauthn.ts';
import { resolveAppIcon } from '@/lib/branding.ts';
import { useCustomIcon } from '@/lib/icons.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import { useRelativePageStore } from '@/stores/relativePage.ts';
import { authRouteState } from './AuthMotion.tsx';
import AuthWrapper from './AuthWrapper.tsx';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PROJECT_URL = 'https://github.com/impulseOSS/regex';

const FOOTER_LINKS = [
  { label: 'Terms', href: '#' },
  { label: 'Privacy', href: '#' },
  { label: 'Docs', href: PROJECT_URL },
  { label: 'Contact support', href: `${PROJECT_URL}/issues` },
];

type OAuthProvider = Awaited<ReturnType<typeof getOAuthProviders>>[number];
type Pending = 'password' | 'passkey' | null;

interface Errors {
  identifier?: string;
  password?: string;
  form?: string;
}

interface BrandMarkProps {
  className?: string;
}

const BrandMark = ({ className }: BrandMarkProps) => {
  const settings = useGlobalStore((state) => state.settings);
  const isLight = useComputedColorScheme('dark') === 'light';
  const icon = resolveAppIcon(settings.app, isLight);

  return <img src={icon} alt='' className={className} />;
};

function OAuthProviderButton({ provider, disabled }: { provider: OAuthProvider; disabled: boolean }) {
  const icon = useCustomIcon(provider.icon, faFingerprint);

  return (
    <Button
      type='button'
      variant='outline'
      disabled={disabled}
      onClick={() => {
        window.location.href = `/api/auth/oauth/redirect/${provider.uuid}`;
      }}
      className='w-full'
    >
      <FontAwesomeIcon icon={icon} />
      Continue with {provider.name}
    </Button>
  );
}

export default function Login() {
  const { doLogin } = useAuth();
  const settings = useGlobalStore((state) => state.settings);
  const { t } = useTranslations();
  const setTitle = useRelativePageStore((state) => state.setTitle);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [errors, setErrors] = React.useState<Errors>({});
  const [pending, setPending] = React.useState<Pending>(null);
  const [oAuthProviders, setOAuthProviders] = React.useState<OAuthProvider[]>([]);
  const captcha = useCaptcha();

  const webauthnEnabled = settings.webauthn?.enabled !== false && window.isSecureContext;
  const discoverableEnabled = webauthnEnabled && settings.webauthn?.allowDiscoverable !== false;
  const showIdentifier = settings.app.passwordLoginEnabled || webauthnEnabled;

  React.useEffect(() => {
    setTitle(settings.app.name);
  }, [settings.app.name, setTitle]);

  React.useEffect(() => {
    getOAuthProviders()
      .then(setOAuthProviders)
      .catch((err) => setErrors((current) => ({ ...current, form: current.form || httpErrorToHuman(err) })));
  }, []);

  React.useEffect(() => {
    const error = searchParams.get('error');
    if (!error) return;

    switch (error) {
      case 'registration_disabled':
        setErrors({ form: t('pages.auth.login.error.registrationDisabled', {}) });
        break;
      case 'user_already_exists':
        setErrors({ form: t('pages.auth.login.error.userAlreadyExists', {}) });
        break;
      case 'security_key_required':
        setErrors({ form: t('pages.auth.login.error.securityKeyRequired', {}) });
        break;
      case 'email_not_verified':
        setErrors({ form: t('pages.auth.login.error.emailNotVerified', {}) });
        break;
      case 'email_reserved':
        setErrors({ form: t('pages.auth.login.error.emailReserved', {}) });
        break;
      case 'access_denied':
        setErrors({ form: t('pages.auth.login.error.oauthCancelled', {}) });
        break;
      default:
        setErrors({ form: t('pages.auth.login.error.oauthFailed', { code: error }) });
        break;
    }

    searchParams.delete('error');
    setSearchParams(searchParams);
  }, [searchParams, setSearchParams, t]);

  const validate = (): Errors => {
    const next: Errors = {};
    const value = identifier.trim();

    if (!value) next.identifier = 'Enter your email or username.';
    else if (value.includes('@') && !EMAIL_PATTERN.test(value)) next.identifier = 'Enter a valid email address.';
    if (settings.app.passwordLoginEnabled && !password) next.password = 'Enter your password.';

    return next;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (pending) return;

    // With password login disabled, the identifier form is only a shortcut to
    // the passkey flow. OAuth buttons are independent and never need a password.
    if (!settings.app.passwordLoginEnabled) {
      if (webauthnEnabled) await handlePasskey();
      return;
    }

    const next = validate();
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    // Keep the same captcha gate as the other authentication forms. In
    // particular, do not let Enter bypass an incomplete interactive widget.
    if (!captcha.isValid) return;

    setPending('password');
    setErrors({});

    try {
      const token = await captcha.getToken();
      const response = await login({
        user: identifier.trim(),
        password,
        captcha: token,
      });

      if (response.type === 'two_factor_required') {
        const authInfo = btoa(
          JSON.stringify({
            user: response.user,
            token: response.token,
            methods: response.methods,
          }),
        )
          .replaceAll('+', '-')
          .replaceAll('/', '_');

        navigate(`/auth/login/checkpoint?data=${authInfo}`, { state: authRouteState(1) });
      } else {
        doLogin(response.user);
      }
    } catch (err) {
      const message = httpErrorToHuman(err);
      setErrors({
        form:
          message === 'password login is disabled for this account'
            ? t('pages.auth.login.error.accountPasswordLoginDisabled', {})
            : message,
      });
      setPassword('');
      document.getElementById('login01-password')?.focus();
    } finally {
      setPending(null);
    }
  };

  const handlePasskey = async () => {
    if (pending) return;

    setErrors({});
    setPending('passkey');

    try {
      if (!webauthnEnabled || !window.navigator.credentials) {
        setErrors({ form: t('pages.auth.login.passkey.error.notSupported', {}) });
        return;
      }

      const value = identifier.trim();
      if (!value && !discoverableEnabled) {
        setErrors({ form: t('pages.auth.login.passkey.error.noUsernamelessKey', {}) });
        return;
      }
      const useDiscoverable = !value;
      const challenge = useDiscoverable ? await getDiscoverableSecurityKeyChallenge() : await getSecurityKeys(value);

      if (!useDiscoverable && challenge.options.publicKey?.allowCredentials?.length === 0) {
        setErrors({ form: 'No passkey is registered for this email or username.' });
        return;
      }

      const credential = await window.navigator.credentials.get(challenge.options);
      const response = useDiscoverable
        ? await postDiscoverableSecurityKeyChallenge(challenge.uuid, credential as PublicKeyCredential)
        : await postSecurityKeyChallenge(challenge.uuid, credential as PublicKeyCredential);

      doLogin(response.user);
    } catch (err) {
      const message =
        err instanceof DOMException
          ? (webauthnErrorMessage(err) ?? t('pages.auth.login.passkey.error.cancelled', {}))
          : httpErrorToHuman(err);
      setErrors({ form: message });
    } finally {
      setPending(null);
    }
  };

  return (
    <AuthWrapper layout='login01' registry={window.extensionContext.extensionRegistry.pages.auth.login.container}>
      <section
        data-slot='login'
        className='auth-shadcn flex min-h-svh flex-col items-center justify-center gap-6 bg-background px-4 py-12'
      >
        <a href='/' aria-label={`${settings.app.name} home`} className='text-foreground'>
          <BrandMark className='size-9 object-contain' />
        </a>

        <h1 className='text-2xl font-semibold tracking-tight'>Sign in to {settings.app.name}</h1>

        <div className='flex w-full max-w-sm flex-col gap-4'>
          {errors.form && (
            <Alert variant='destructive' data-slot='login-error'>
              <CircleAlert />
              <AlertTitle>{errors.form}</AlertTitle>
            </Alert>
          )}

          <Card data-slot='login-card'>
            <CardContent>
              <form data-slot='login-form' noValidate onSubmit={handleSubmit}>
                <FieldGroup className='gap-5'>
                  {showIdentifier && (
                    <Field data-invalid={Boolean(errors.identifier) || undefined}>
                      <FieldLabel htmlFor='login01-email'>Email or username</FieldLabel>
                      <Input
                        id='login01-email'
                        type='text'
                        value={identifier}
                        onChange={(event) => {
                          setIdentifier(event.target.value);
                          setErrors((current) => ({ ...current, identifier: undefined, form: undefined }));
                        }}
                        autoComplete='username'
                        autoFocus
                        aria-invalid={Boolean(errors.identifier) || undefined}
                        aria-describedby={errors.identifier ? 'login01-email-error' : undefined}
                      />
                      <FieldError id='login01-email-error'>{errors.identifier}</FieldError>
                    </Field>
                  )}

                  {settings.app.passwordLoginEnabled && (
                    <Field data-invalid={Boolean(errors.password) || undefined}>
                      <div className='flex items-center justify-between'>
                        <FieldLabel htmlFor='login01-password'>Password</FieldLabel>
                        <NavLink
                          to='/auth/forgot-password'
                          className='text-sm text-primary underline-offset-4 hover:underline'
                        >
                          Forgot password?
                        </NavLink>
                      </div>
                      <PasswordInput
                        id='login01-password'
                        value={password}
                        disabled={pending !== null}
                        onValueChange={(value) => {
                          setPassword(value);
                          setErrors((current) => ({ ...current, password: undefined, form: undefined }));
                        }}
                      >
                        <PasswordInputField
                          autoComplete='current-password'
                          aria-invalid={Boolean(errors.password) || undefined}
                          aria-describedby={errors.password ? 'login01-password-error' : undefined}
                        />
                      </PasswordInput>
                      <FieldError id='login01-password-error'>{errors.password}</FieldError>
                    </Field>
                  )}

                  {settings.app.passwordLoginEnabled && (
                    <>
                      <Button type='submit' disabled={pending !== null || !captcha.isValid} className='w-full'>
                        {pending === 'password' && <Spinner />}
                        {pending === 'password' ? 'Signing in…' : 'Sign in'}
                      </Button>

                      <div className='[&_[data-slot=field-separator-content]]:bg-card'>
                        <FieldSeparator>or</FieldSeparator>
                      </div>
                    </>
                  )}

                  {webauthnEnabled && (
                    <Button
                      type='button'
                      variant='outline'
                      disabled={pending !== null}
                      onClick={handlePasskey}
                      className='w-full'
                    >
                      {pending === 'passkey' ? <Spinner /> : <KeyRound />}
                      {pending === 'passkey' ? 'Waiting for passkey…' : 'Sign in with a passkey'}
                    </Button>
                  )}

                  {oAuthProviders.length > 3 ? (
                    <Button
                      type='button'
                      variant='outline'
                      disabled={pending !== null}
                      onClick={() => navigate('/auth/login/oauth', { state: authRouteState(1) })}
                      className='w-full'
                    >
                      {t('pages.auth.login.step.username.button.oauthLogin', {})}
                    </Button>
                  ) : (
                    oAuthProviders.map((provider) => (
                      <OAuthProviderButton key={provider.uuid} provider={provider} disabled={pending !== null} />
                    ))
                  )}
                </FieldGroup>
              </form>
            </CardContent>
          </Card>

          <Captcha {...captcha.props} />

          {settings.app.registrationEnabled && settings.app.passwordLoginEnabled && (
            <p className='text-center text-sm text-muted-foreground'>
              New to {settings.app.name}?{' '}
              <NavLink to='/auth/register' className='font-medium text-primary underline-offset-4 hover:underline'>
                Create an account
              </NavLink>
            </p>
          )}
        </div>

        <nav
          aria-label='Footer'
          className='flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground'
        >
          {FOOTER_LINKS.map(({ label, href }) => (
            <a
              key={label}
              href={href}
              target={href.startsWith('http') ? '_blank' : undefined}
              rel={href.startsWith('http') ? 'noreferrer' : undefined}
              className='hover:text-foreground hover:underline'
            >
              {label}
            </a>
          ))}
        </nav>
      </section>
    </AuthWrapper>
  );
}
