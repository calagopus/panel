// Login 01 layout from Hirael (MIT), Mohammad Shehadeh.
// https://github.com/MohammadShehadeh/hirael
// Adapted to use Regex branding and the panel's existing authentication APIs.

import '@fontsource-variable/outfit';
import { useComputedColorScheme } from '@mantine/core';
import { CircleAlert, KeyRound, X } from 'lucide-react';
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
import OAuthProviderButton, { isGitHubOAuthProvider } from '@/elements/auth/OAuthProviderButton.tsx';
import Captcha, { useCaptcha } from '@/elements/captcha/Captcha.tsx';
import PasskeyAnimation, {
  PASSKEY_ERROR_DURATION,
  PASSKEY_SUCCESS_DURATION,
  type PasskeyAnimationState,
  waitForPasskeyAnimation,
} from '@/elements/feedback/PasskeyAnimation.tsx';
import HiddenUsernameInput from '@/elements/input/HiddenUsernameInput.tsx';
import { StepTransition, useShake, useStepDirection } from '@/elements/motion/StepMotion.tsx';
import { webauthnErrorMessage } from '@/lib/auth/webauthn.ts';
import { resolveAppIcon } from '@/lib/branding.ts';
import { authPasswordSchema, authUsernameSchema } from '@/lib/schemas/auth.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import { useRelativePageStore } from '@/stores/relativePage.ts';
import { AuthAlerts, authRouteState, useRouteDirection } from './AuthMotion.tsx';
import AuthWrapper from './AuthWrapper.tsx';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PROJECT_URL = 'https://github.com/impulseOSS/regex';

const FOOTER_LINKS = [
  { label: 'terms', href: '#' },
  { label: 'privacy', href: '#' },
  { label: 'docs', href: PROJECT_URL },
  { label: 'contactSupport', href: `${PROJECT_URL}/issues` },
] as const;

const loginOAuthButtonClass =
  '!h-9 !rounded-[var(--radius)] !border !border-[var(--border)] !bg-background !font-medium !text-[var(--foreground)] !shadow-none hover:!bg-accent hover:!text-accent-foreground';

type LoginUser = Parameters<ReturnType<typeof useAuth>['doLogin']>[0];
type OAuthProvider = Awaited<ReturnType<typeof getOAuthProviders>>[number];
type Step = 'identifier' | 'passkey' | 'password';
type View = Step | 'identifier-passkey';

const viewOrder = ['identifier', 'identifier-passkey', 'passkey', 'password'] as const;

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

export default function Login() {
  const { doLogin } = useAuth();
  const settings = useGlobalStore((state) => state.settings);
  const { t } = useTranslations();
  const setTitle = useRelativePageStore((state) => state.setTitle);
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [step, setStep] = React.useState<Step>('identifier');
  const [loading, setLoading] = React.useState(false);
  const [identifier, setIdentifier] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [errors, setErrors] = React.useState<Errors>({});
  const [oAuthProviders, setOAuthProviders] = React.useState<OAuthProvider[]>([]);
  const [hasPasskey, setHasPasskey] = React.useState(false);
  const [passkeyState, setPasskeyState] = React.useState<PasskeyAnimationState>('idle');
  const [cardRef, shakeCard] = useShake();
  const captcha = useCaptcha();

  const webauthnEnabled = settings.webauthn?.enabled !== false && window.isSecureContext;
  const discoverableEnabled = webauthnEnabled && settings.webauthn?.allowDiscoverable !== false;
  const showIdentifier = settings.app.passwordLoginEnabled || webauthnEnabled;
  const passkeyCeremonyActive = passkeyState !== 'idle';
  const view: View = step === 'identifier' && passkeyCeremonyActive ? 'identifier-passkey' : step;
  const routeDirection = useRouteDirection();
  const direction = useStepDirection(viewOrder, view, routeDirection);

  React.useEffect(() => {
    setTitle(settings.app.name);
  }, [settings.app.name, setTitle]);

  React.useEffect(() => {
    getOAuthProviders()
      .then((providers) => setOAuthProviders(providers.filter((provider) => !isGitHubOAuthProvider(provider))))
      .catch((err) => setErrors((current) => ({ ...current, form: current.form || httpErrorToHuman(err) })));
  }, []);

  React.useEffect(() => {
    const error = searchParams.get('error');
    if (!error) return;

    let message: string;
    switch (error) {
      case 'registration_disabled':
        message = t('pages.auth.login.error.registrationDisabled', {});
        break;
      case 'user_already_exists':
        message = t('pages.auth.login.error.userAlreadyExists', {});
        break;
      case 'security_key_required':
        message = t('pages.auth.login.error.securityKeyRequired', {});
        break;
      case 'email_not_verified':
        message = t('pages.auth.login.error.emailNotVerified', {});
        break;
      case 'email_reserved':
        message = t('pages.auth.login.error.emailReserved', {});
        break;
      case 'access_denied':
        message = t('pages.auth.login.error.oauthCancelled', {});
        break;
      default:
        message = t('pages.auth.login.error.oauthFailed', { code: error });
        break;
    }

    setErrors({ form: message });
    searchParams.delete('error');
    setSearchParams(searchParams);
  }, [searchParams, setSearchParams, t]);

  const showFormError = (message: string) => {
    setErrors((current) => ({ ...current, form: message }));
  };

  const fail = (message: string) => {
    showFormError(message);
    shakeCard();
  };

  const goToStep = (next: Step) => {
    setErrors({});
    setStep(next);
  };

  const validateIdentifier = (): string | undefined => {
    const value = identifier.trim();
    if (!authUsernameSchema.safeParse({ username: value }).success) {
      return t('pages.auth.login.error.usernameRequired', {});
    }
    if (value.includes('@') && !EMAIL_PATTERN.test(value)) {
      return t('pages.auth.login.error.emailInvalid', {});
    }
    return undefined;
  };

  const validatePassword = (): string | undefined => {
    if (!password) return t('pages.auth.login.error.passwordRequired', {});
    if (!authPasswordSchema.safeParse({ password }).success) {
      return t('pages.auth.login.error.passwordTooLong', {});
    }
    return undefined;
  };

  const runPasskeyAuth = async (
    getChallenge: () => Promise<{ uuid: string; options?: CredentialRequestOptions }>,
    submit: (uuid: string, credential: PublicKeyCredential) => Promise<{ user: LoginUser }>,
    dismissedMessage: string,
    { automatic = false, requireRegistered = false }: { automatic?: boolean; requireRegistered?: boolean } = {},
  ) => {
    if (!window.navigator.credentials) {
      fail(t('pages.auth.login.passkey.error.notSupported', {}));
      return;
    }

    setLoading(true);
    setErrors({});
    setPasskeyState('waiting');

    try {
      const { uuid, options } = await getChallenge();
      if (requireRegistered && options?.publicKey?.allowCredentials?.length === 0) {
        showFormError(t('pages.auth.login.passkey.error.noPasskeyRegistered', {}));
        setPasskeyState('idle');
        return;
      }

      const credential = await window.navigator.credentials.get(options!);
      setPasskeyState('verifying');
      const response = await submit(uuid, credential as PublicKeyCredential);

      setPasskeyState('success');
      await waitForPasskeyAnimation(PASSKEY_SUCCESS_DURATION);
      doLogin(response.user);
    } catch (err) {
      if (automatic && err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'AbortError')) {
        setPasskeyState('idle');
        return;
      }

      let message: string;
      if (!(err instanceof DOMException)) {
        message = httpErrorToHuman(err);
      } else {
        switch (err.name) {
          case 'AbortError':
            message = t('pages.auth.login.passkey.error.cancelled', {});
            break;
          case 'NotAllowedError':
            message = dismissedMessage;
            break;
          default:
            message = webauthnErrorMessage(err) ?? `${err.name}: ${err.message}`;
            break;
        }
      }

      showFormError(message);
      setPasskeyState('error');
      await waitForPasskeyAnimation(PASSKEY_ERROR_DURATION);
      setPasskeyState('idle');
    } finally {
      setLoading(false);
    }
  };

  const doDiscoverablePasskeyAuth = () =>
    runPasskeyAuth(
      getDiscoverableSecurityKeyChallenge,
      postDiscoverableSecurityKeyChallenge,
      t('pages.auth.login.passkey.error.noUsernamelessKey', {}),
    );

  const doPasskeyAuth = () => {
    if (!identifier.trim()) return doDiscoverablePasskeyAuth();
    return runPasskeyAuth(
      () => getSecurityKeys(identifier.trim()),
      postSecurityKeyChallenge,
      t('pages.auth.login.passkey.error.dismissed', {}),
      { requireRegistered: true },
    );
  };

  const handleIdentifierSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;

    const identifierError = validateIdentifier();
    setErrors((current) => ({ ...current, identifier: identifierError, form: undefined }));
    if (identifierError) {
      shakeCard();
      return;
    }

    if (!webauthnEnabled) {
      if (settings.app.passwordLoginEnabled) goToStep('password');
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      const keys = await getSecurityKeys(identifier.trim());
      const userHasPasskey = keys.options.publicKey?.allowCredentials?.length !== 0;
      setHasPasskey(userHasPasskey);

      if (!userHasPasskey) {
        if (!settings.app.passwordLoginEnabled) {
          fail(t('pages.auth.login.error.passwordLoginDisabled', {}));
          return;
        }
        setStep('password');
        return;
      }

      setStep('passkey');
      await runPasskeyAuth(
        () => Promise.resolve(keys),
        postSecurityKeyChallenge,
        t('pages.auth.login.passkey.error.dismissed', {}),
        { automatic: true, requireRegistered: true },
      );
    } catch (err) {
      fail(httpErrorToHuman(err));
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;

    if (!identifier.trim()) {
      goToStep('identifier');
      return;
    }

    const passwordError = validatePassword();
    setErrors((current) => ({ ...current, password: passwordError, form: undefined }));
    if (passwordError || !captcha.isValid) return;

    setLoading(true);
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
      if (message === 'password login is disabled for this account') {
        showFormError(t('pages.auth.login.error.accountPasswordLoginDisabled', {}));
        if (hasPasskey) setStep('passkey');
      } else {
        fail(message);
        setPassword('');
        document.getElementById('login01-password')?.focus();
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePasskeyButton = () => {
    if (loading) return;
    if (identifier.trim()) {
      setStep('passkey');
      doPasskeyAuth();
    } else {
      doDiscoverablePasskeyAuth();
    }
  };

  const passkeyLabels: Record<PasskeyAnimationState, { title?: string; description?: string }> = {
    idle: {},
    waiting: {
      title: t('pages.auth.login.passkey.state.waiting.title', {}),
      description: t('pages.auth.login.passkey.state.waiting.description', {}),
    },
    verifying: {
      title: t('pages.auth.login.passkey.state.verifying.title', {}),
      description: t('pages.auth.login.passkey.state.verifying.description', {}),
    },
    success: {
      title: t('pages.auth.login.passkey.state.success.title', {}),
      description: t('pages.auth.login.passkey.state.success.description', {}),
    },
    error: {
      title: t('pages.auth.login.passkey.state.error.title', {}),
    },
  };

  const passkeyAnimation = (
    <PasskeyAnimation
      state={passkeyState}
      title={passkeyLabels[passkeyState].title}
      description={passkeyLabels[passkeyState].description}
      size={80}
    />
  );

  const renderOAuthButtons = () =>
    oAuthProviders.length > 3 ? (
      <Button
        type='button'
        variant='outline'
        disabled={loading}
        onClick={() => navigate('/auth/login/oauth', { state: authRouteState(1) })}
        className='w-full'
      >
        {t('pages.auth.login.step.username.button.oauthLogin', {})}
      </Button>
    ) : (
      oAuthProviders.map((provider) => (
        <OAuthProviderButton
          key={provider.uuid}
          oAuthProvider={provider}
          disabled={loading}
          variant='outline'
          className={`w-full ${loginOAuthButtonClass}`}
        />
      ))
    );

  const renderIdentifier = () => {
    if (!showIdentifier) {
      return <div className='flex flex-col gap-4'>{renderOAuthButtons()}</div>;
    }

    return (
      <form data-slot='login-form' noValidate onSubmit={handleIdentifierSubmit}>
        <FieldGroup className='gap-5'>
          <Field data-invalid={Boolean(errors.identifier) || undefined}>
            <FieldLabel htmlFor='login01-email'>{t('common.form.usernameOrEmail', {})}</FieldLabel>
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

          {settings.app.passwordLoginEnabled && (
            <NavLink
              to='/auth/forgot-password'
              className='w-fit text-sm text-primary underline-offset-4 hover:underline'
            >
              {t('pages.auth.login.step.username.link.forgotPassword', {})}
            </NavLink>
          )}

          <Button type='submit' disabled={loading} className='w-full'>
            {loading && <Spinner />}
            {t('common.button.continue', {})}
          </Button>

          {(oAuthProviders.length > 0 || discoverableEnabled) && (
            <div className='[&_[data-slot=field-separator-content]]:bg-card'>
              <FieldSeparator>{t('common.divider.or', {})}</FieldSeparator>
            </div>
          )}

          {webauthnEnabled && (discoverableEnabled || identifier.trim()) && (
            <Button type='button' variant='outline' disabled={loading} onClick={handlePasskeyButton} className='w-full'>
              {loading ? <Spinner /> : <KeyRound />}
              {t('pages.auth.login.step.username.button.passkeyLogin', {})}
            </Button>
          )}

          {renderOAuthButtons()}
        </FieldGroup>
      </form>
    );
  };

  const renderPassword = () => (
    <form data-slot='login-form' noValidate onSubmit={handlePasswordSubmit}>
      <HiddenUsernameInput username={identifier} />
      <FieldGroup className='gap-5'>
        <p className='text-sm text-muted-foreground'>
          {t('pages.auth.login.step.password.subtitle', { username: identifier })}
        </p>
        <Field data-invalid={Boolean(errors.password) || undefined}>
          <div className='flex items-center justify-between'>
            <FieldLabel htmlFor='login01-password'>{t('common.form.password', {})}</FieldLabel>
            <NavLink to='/auth/forgot-password' className='text-sm text-primary underline-offset-4 hover:underline'>
              {t('pages.auth.login.step.password.button.forgotPassword', {})}
            </NavLink>
          </div>
          <PasswordInput
            id='login01-password'
            value={password}
            disabled={loading}
            onValueChange={(value) => {
              setPassword(value);
              setErrors((current) => ({ ...current, password: undefined, form: undefined }));
            }}
          >
            <PasswordInputField
              autoComplete='current-password'
              toggleLabel={{
                show: t('common.form.showPassword', {}),
                hide: t('common.form.hidePassword', {}),
              }}
              autoFocus
              aria-invalid={Boolean(errors.password) || undefined}
              aria-describedby={errors.password ? 'login01-password-error' : undefined}
            />
          </PasswordInput>
          <FieldError id='login01-password-error'>{errors.password}</FieldError>
        </Field>

        <Button type='submit' disabled={loading || !captcha.isValid} className='w-full'>
          {loading && <Spinner />}
          {t('pages.auth.login.step.password.button.signIn', {})}
        </Button>

        <div className='[&_[data-slot=field-separator-content]]:bg-card'>
          <FieldSeparator>{t('common.divider.or', {})}</FieldSeparator>
        </div>

        <Button
          type='button'
          variant='outline'
          disabled={loading}
          onClick={() => goToStep('identifier')}
          className='w-full'
        >
          {t('common.button.back', {})}
        </Button>

        {oAuthProviders.length > 0 && (
          <>
            <div className='[&_[data-slot=field-separator-content]]:bg-card'>
              <FieldSeparator>{t('common.divider.or', {})}</FieldSeparator>
            </div>
            <p className='text-sm text-muted-foreground'>{t('pages.auth.login.step.password.providerHint', {})}</p>
            {renderOAuthButtons()}
          </>
        )}
      </FieldGroup>
    </form>
  );

  const renderPasskey = () => (
    <div className='flex flex-col gap-5'>
      {passkeyAnimation}
      <Button type='button' disabled={loading} onClick={doPasskeyAuth} className='w-full'>
        {loading ? <Spinner /> : <KeyRound />}
        {t('pages.auth.login.step.passkey.button.usePasskey', {})}
      </Button>
      <div className='[&_[data-slot=field-separator-content]]:bg-card'>
        <FieldSeparator>{t('common.divider.or', {})}</FieldSeparator>
      </div>
      {settings.app.passwordLoginEnabled && (
        <Button
          type='button'
          variant='outline'
          disabled={passkeyCeremonyActive}
          onClick={() => goToStep('password')}
          className='w-full'
        >
          {t('common.button.usePassword', {})}
        </Button>
      )}
      <Button
        type='button'
        variant='ghost'
        disabled={passkeyCeremonyActive}
        onClick={() => goToStep('identifier')}
        className='w-full'
      >
        {t('common.button.back', {})}
      </Button>
    </div>
  );

  const viewContent = (() => {
    switch (view) {
      case 'identifier-passkey':
        return passkeyAnimation;
      case 'passkey':
        return renderPasskey();
      case 'password':
        return renderPassword();
      default:
        return renderIdentifier();
    }
  })();

  return (
    <AuthWrapper layout='login01' registry={window.extensionContext.extensionRegistry.pages.auth.login.container}>
      <section data-slot='login' className='auth-shadcn flex w-full flex-col items-center gap-6 bg-background'>
        <a
          href='/'
          aria-label={t('pages.auth.login.homeLabel', { name: settings.app.name })}
          className='text-foreground'
        >
          <BrandMark className='size-9 object-contain' />
        </a>

        <h1 className='text-2xl font-semibold tracking-tight'>
          {t('pages.auth.login.title', { name: settings.app.name })}
        </h1>

        <div className='flex w-full max-w-sm flex-col gap-4'>
          <AuthAlerts error='' onCloseError={() => setErrors((current) => ({ ...current, form: undefined }))} />
          {errors.form && (
            <Alert variant='destructive' data-slot='login-error' className='pr-10'>
              <CircleAlert />
              <AlertTitle>{errors.form}</AlertTitle>
              <Button
                type='button'
                variant='ghost'
                size='icon'
                className='absolute right-2 top-2 size-6'
                aria-label={t('common.alert.dismissError', {})}
                onClick={() => setErrors((current) => ({ ...current, form: undefined }))}
              >
                <X />
              </Button>
            </Alert>
          )}

          <div ref={cardRef}>
            <Card data-slot='login-card'>
              <CardContent>
                <StepTransition stepKey={view} direction={direction}>
                  {viewContent}
                </StepTransition>
              </CardContent>
            </Card>
          </div>

          <Captcha {...captcha.props} />

          {view === 'identifier' && settings.app.registrationEnabled && settings.app.passwordLoginEnabled && (
            <p className='text-center text-sm text-muted-foreground'>
              {t('pages.auth.login.step.username.link.notRegistered', {})}{' '}
              <NavLink to='/auth/register' className='font-medium text-primary underline-offset-4 hover:underline'>
                {t('pages.auth.login.step.username.link.createAccount', {})}
              </NavLink>
            </p>
          )}
        </div>

        <nav
          aria-label={t('pages.auth.login.footer.label', {})}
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
              {t(`pages.auth.login.footer.${label}`, {})}
            </a>
          ))}
        </nav>
      </section>
    </AuthWrapper>
  );
}
