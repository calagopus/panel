import { faFingerprint, faLock, faUser } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect, useRef, useState } from 'react';
import { NavLink, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import getDiscoverableSecurityKeyChallenge from '@/api/auth/getDiscoverableSecurityKeyChallenge.ts';
import getOAuthProviders from '@/api/auth/getOAuthProviders.ts';
import getSecurityKeys from '@/api/auth/getSecurityKeys.ts';
import login from '@/api/auth/login.ts';
import postDiscoverableSecurityKeyChallenge from '@/api/auth/postDiscoverableSecurityKeyChallenge.ts';
import postSecurityKeyChallenge from '@/api/auth/postSecurityKeyChallenge.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import OAuthProviderButton from '@/elements/auth/OAuthProviderButton.tsx';
import Button from '@/elements/buttons/Button.tsx';
import Captcha, { useCaptcha } from '@/elements/captcha/Captcha.tsx';
import PasskeyAnimation, {
  PASSKEY_ERROR_DURATION,
  PASSKEY_SUCCESS_DURATION,
  PasskeyAnimationState,
  waitForPasskeyAnimation,
} from '@/elements/feedback/PasskeyAnimation.tsx';
import HiddenUsernameInput from '@/elements/input/HiddenUsernameInput.tsx';
import PasswordInput from '@/elements/input/PasswordInput.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Divider from '@/elements/layout/Divider.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import { StepItem, useShake, useStepDirection } from '@/elements/motion/StepMotion.tsx';
import Text from '@/elements/typography/Text.tsx';
import { webauthnErrorMessage } from '@/lib/auth/webauthn.ts';
import { authPasswordSchema, authUsernameSchema } from '@/lib/schemas/auth.ts';
import { oAuthProviderSchema } from '@/lib/schemas/generic.ts';
import { liveValidation } from '@/plugins/form/liveValidation.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import { AuthAlerts, authRouteState, StepCard, StepHeader, useRouteDirection } from './AuthMotion.tsx';
import AuthWrapper from './AuthWrapper.tsx';

type LoginUser = Parameters<ReturnType<typeof useAuth>['doLogin']>[0];

const viewOrder = ['username', 'username-passkey', 'passkey', 'password'] as const;

export default function Login() {
  const { doLogin } = useAuth();
  const settings = useGlobalStore((state) => state.settings);
  const { t } = useTranslations();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState<'username' | 'passkey' | 'password'>('username');
  const [oAuthProviders, setOAuthProviders] = useState<z.infer<typeof oAuthProviderSchema>[]>([]);
  const [passkeyUuid, setPasskeyUuid] = useState('');
  const [passkeyOptions, setPasskeyOptions] = useState<CredentialRequestOptions>();
  const [passkeyState, setPasskeyState] = useState<PasskeyAnimationState>('idle');
  const captcha = useCaptcha();
  const [cardRef, shakeCard] = useShake();
  const passwordInputRef = useRef<HTMLInputElement>(null);

  const webauthnEnabled = settings.webauthn?.enabled !== false && window.isSecureContext;
  const discoverableEnabled = webauthnEnabled && settings.webauthn?.allowDiscoverable !== false;

  const passkeyCeremonyActive = passkeyState !== 'idle';
  const view = step === 'username' && passkeyCeremonyActive ? 'username-passkey' : step;
  const routeDirection = useRouteDirection();
  const direction = useStepDirection(viewOrder, view, routeDirection);

  const usernameForm = useForm({
    initialValues: {
      username: '',
    },
    ...liveValidation,
    validate: zod4Resolver(authUsernameSchema),
  });

  const passwordForm = useForm({
    initialValues: {
      password: '',
    },
    ...liveValidation,
    validate: zod4Resolver(authPasswordSchema),
  });

  useEffect(() => {
    getOAuthProviders().then((oAuthProviders) => {
      setOAuthProviders(oAuthProviders);
    });
  }, []);

  useEffect(() => {
    const error = searchParams.get('error');
    if (error) {
      switch (error) {
        case 'registration_disabled':
          setError(t('pages.auth.login.error.registrationDisabled', {}));
          break;
        case 'user_already_exists':
          setError(t('pages.auth.login.error.userAlreadyExists', {}));
          break;
        case 'security_key_required':
          setError(t('pages.auth.login.error.securityKeyRequired', {}));
          break;
        case 'email_not_verified':
          setError(t('pages.auth.login.error.emailNotVerified', {}));
          break;
        case 'email_reserved':
          setError(t('pages.auth.login.error.emailReserved', {}));
          break;
        case 'access_denied':
          setError(t('pages.auth.login.error.oauthCancelled', {}));
          break;
        default:
          setError(t('pages.auth.login.error.oauthFailed', { code: error }));
          break;
      }

      searchParams.delete('error');
      setSearchParams(searchParams);
    }
  }, [searchParams]);

  const fail = (message: string) => {
    setError(message);
    shakeCard();
  };

  const goToStep = (next: typeof step) => {
    setError('');
    setStep(next);
  };

  const doSubmitUsername = () => {
    if (!usernameForm.values.username) {
      fail(t('pages.auth.login.error.usernameRequired', {}));
      return;
    }

    if (!webauthnEnabled) {
      goToStep('password');
      return;
    }

    setLoading(true);
    setError('');

    getSecurityKeys(usernameForm.values.username)
      .then((keys) => {
        if (keys.options.publicKey?.allowCredentials?.length === 0) {
          if (!settings.app.passwordLoginEnabled) {
            fail(t('pages.auth.login.error.passwordLoginDisabled', {}));
            return;
          }

          setStep('password');
        } else {
          setPasskeyUuid(keys.uuid);
          setPasskeyOptions(keys.options);
          setStep('passkey');

          return runPasskeyAuth(
            () => Promise.resolve({ uuid: keys.uuid, options: keys.options }),
            postSecurityKeyChallenge,
            t('pages.auth.login.passkey.error.dismissed', {}),
            { automatic: true },
          );
        }
      })
      .catch((err) => {
        fail(err.message);
      })
      .finally(() => setLoading(false));
  };

  const runPasskeyAuth = async (
    getChallenge: () => Promise<{ uuid: string; options?: CredentialRequestOptions }>,
    submit: (uuid: string, credential: PublicKeyCredential) => Promise<{ user: LoginUser }>,
    dismissedMessage: string,
    { automatic = false }: { automatic?: boolean } = {},
  ) => {
    if (!window.navigator.credentials) {
      fail(t('pages.auth.login.passkey.error.notSupported', {}));
      return;
    }

    setLoading(true);
    setError('');
    setPasskeyState('waiting');

    try {
      const { uuid, options } = await getChallenge();
      const credential = await window.navigator.credentials.get(options);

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

      setError(message);
      setPasskeyState('error');
      await waitForPasskeyAnimation(PASSKEY_ERROR_DURATION);
      setPasskeyState('idle');
    } finally {
      setLoading(false);
    }
  };

  const doPasskeyAuth = () =>
    runPasskeyAuth(
      () => Promise.resolve({ uuid: passkeyUuid, options: passkeyOptions }),
      postSecurityKeyChallenge,
      t('pages.auth.login.passkey.error.dismissed', {}),
    );

  const doDiscoverablePasskeyAuth = () =>
    runPasskeyAuth(
      getDiscoverableSecurityKeyChallenge,
      postDiscoverableSecurityKeyChallenge,
      t('pages.auth.login.passkey.error.noUsernamelessKey', {}),
    );

  const doSubmitPassword = async () => {
    setLoading(true);
    setError('');

    try {
      const token = await captcha.getToken();
      const response = await login({
        user: usernameForm.values.username,
        password: passwordForm.values.password,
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
        setError(t('pages.auth.login.error.accountPasswordLoginDisabled', {}));
        if (passkeyUuid) setStep('passkey');
      } else {
        fail(message);
        passwordForm.setFieldValue('password', '');
        passwordInputRef.current?.focus();
      }
    }
    setLoading(false);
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
    />
  );

  const oAuthButtons =
    oAuthProviders.length > 3 ? (
      <StepItem>
        <Button
          variant='light'
          onClick={() => navigate('/auth/login/oauth', { state: authRouteState(1) })}
          size='md'
          fullWidth
        >
          {t('pages.auth.login.step.username.button.oauthLogin', {})}
        </Button>
      </StepItem>
    ) : (
      oAuthProviders.map((oAuthProvider) => (
        <StepItem key={oAuthProvider.uuid}>
          <OAuthProviderButton oAuthProvider={oAuthProvider} />
        </StepItem>
      ))
    );

  const header: Record<typeof view, { title: string; subtitle: string }> = {
    username: {
      title: t('pages.auth.login.step.username.title', {}),
      subtitle:
        settings.app.passwordLoginEnabled || webauthnEnabled
          ? t('pages.auth.login.step.username.subtitle', {})
          : t('pages.auth.login.step.username.subtitleProviderOnly', {}),
    },
    'username-passkey': {
      title: t('pages.auth.login.step.username.button.passkeyLogin', {}),
      subtitle: t('pages.auth.login.step.username.passkeySubtitle', {}),
    },
    passkey: {
      title: t('pages.auth.login.step.passkey.title', {}),
      subtitle: t('pages.auth.login.step.passkey.subtitle', { username: usernameForm.values.username }),
    },
    password: {
      title: t('pages.auth.login.step.password.title', {}),
      subtitle: t('pages.auth.login.step.password.subtitle', { username: usernameForm.values.username }),
    },
  };

  const stepClassName = 'flex flex-col gap-(--mantine-spacing-md)';

  return (
    <AuthWrapper registry={window.extensionContext.extensionRegistry.pages.auth.login.container}>
      <AuthAlerts error={error} onCloseError={() => setError('')} />

      <Stack className='w-full'>
        <StepHeader stepKey={view} direction={direction} title={header[view].title} subtitle={header[view].subtitle} />

        <div ref={cardRef}>
          <StepCard stepKey={view} direction={direction}>
            {view === 'username-passkey' ? (
              <StepItem>{passkeyAnimation}</StepItem>
            ) : view === 'username' ? (
              <form className={stepClassName} onSubmit={usernameForm.onSubmit(() => doSubmitUsername())}>
                {(settings.app.passwordLoginEnabled || webauthnEnabled) && (
                  <>
                    <StepItem className='flex flex-col gap-1'>
                      <TextInput
                        label={t('common.form.usernameOrEmail', {})}
                        placeholder={t('pages.auth.login.step.username.form.usernameOrEmailPlaceholder', {})}
                        autoComplete='username'
                        leftSection={<FontAwesomeIcon icon={faUser} />}
                        size='md'
                        autoFocus
                        {...usernameForm.getInputProps('username')}
                      />
                      {settings.app.passwordLoginEnabled && (
                        <NavLink
                          className='w-fit text-(--mantine-color-dimmed) transition-colors hover:text-(--mantine-color-text)'
                          to='/auth/forgot-password'
                        >
                          {t('pages.auth.login.step.username.link.forgotPassword', {})}
                        </NavLink>
                      )}
                    </StepItem>
                    <StepItem>
                      <Button type='submit' disabled={!usernameForm.isValid()} loading={loading} size='md' fullWidth>
                        {t('common.button.continue', {})}
                      </Button>
                    </StepItem>

                    {(oAuthProviders.length > 0 || discoverableEnabled) && (
                      <StepItem>
                        <Divider label={t('common.divider.or', {})} labelPosition='center' />
                      </StepItem>
                    )}
                  </>
                )}

                {discoverableEnabled && (
                  <StepItem>
                    <Button
                      variant='light'
                      onClick={doDiscoverablePasskeyAuth}
                      loading={loading}
                      leftSection={<FontAwesomeIcon icon={faFingerprint} />}
                      size='md'
                      fullWidth
                    >
                      {t('pages.auth.login.step.username.button.passkeyLogin', {})}
                    </Button>
                  </StepItem>
                )}

                {oAuthButtons}
                {settings.app.registrationEnabled && settings.app.passwordLoginEnabled && (
                  <StepItem>
                    <NavLink
                      to='/auth/register'
                      className='group text-(--mantine-color-dimmed) flex gap-1 items-center w-fit'
                    >
                      {t('pages.auth.login.step.username.link.notRegistered', {})}{' '}
                      <p className='transition-colors group-hover:text-(--mantine-color-text)'>
                        {t('pages.auth.login.step.username.link.createAccount', {})}
                      </p>
                    </NavLink>
                  </StepItem>
                )}
              </form>
            ) : view === 'passkey' ? (
              <div className={stepClassName}>
                <StepItem>{passkeyAnimation}</StepItem>

                <StepItem>
                  <Button
                    onClick={doPasskeyAuth}
                    loading={loading}
                    leftSection={<FontAwesomeIcon icon={faFingerprint} />}
                    size='md'
                    fullWidth
                  >
                    {t('pages.auth.login.step.passkey.button.usePasskey', {})}
                  </Button>
                </StepItem>

                <StepItem>
                  <Divider label={t('common.divider.or', {})} labelPosition='center' />
                </StepItem>

                {settings.app.passwordLoginEnabled && (
                  <StepItem>
                    <Button
                      variant='light'
                      onClick={() => goToStep('password')}
                      disabled={passkeyCeremonyActive}
                      size='md'
                      fullWidth
                    >
                      {t('common.button.usePassword', {})}
                    </Button>
                  </StepItem>
                )}
                <StepItem>
                  <Button
                    variant='light'
                    onClick={() => goToStep('username')}
                    disabled={passkeyCeremonyActive}
                    size='md'
                    fullWidth
                  >
                    {t('common.button.back', {})}
                  </Button>
                </StepItem>
              </div>
            ) : view === 'password' ? (
              <form
                className={stepClassName}
                onSubmit={passwordForm.onSubmit(() => {
                  if (captcha.isValid) {
                    doSubmitPassword();
                  }
                })}
              >
                <HiddenUsernameInput username={usernameForm.values.username} />
                <StepItem>
                  <PasswordInput
                    ref={passwordInputRef}
                    label={t('common.form.password', {})}
                    placeholder={t('pages.auth.login.step.password.form.passwordPlaceholder', {})}
                    autoComplete='current-password'
                    leftSection={<FontAwesomeIcon icon={faLock} />}
                    size='md'
                    autoFocus
                    {...passwordForm.getInputProps('password')}
                  />
                </StepItem>
                <StepItem>
                  <Button
                    type='submit'
                    disabled={!passwordForm.isValid() || (!captcha.isValid && !loading)}
                    loading={loading}
                    size='md'
                    fullWidth
                  >
                    {t('pages.auth.login.step.password.button.signIn', {})}
                  </Button>
                </StepItem>

                <StepItem>
                  <Divider label={t('common.divider.or', {})} labelPosition='center' />
                </StepItem>

                <StepItem>
                  <Button variant='light' onClick={() => navigate('/auth/forgot-password')} size='md' fullWidth>
                    {t('pages.auth.login.step.password.button.forgotPassword', {})}
                  </Button>
                </StepItem>
                <StepItem>
                  <Button variant='light' onClick={() => goToStep('username')} size='md' fullWidth>
                    {t('common.button.back', {})}
                  </Button>
                </StepItem>

                {oAuthProviders.length > 0 && (
                  <>
                    <StepItem>
                      <Divider label={t('common.divider.or', {})} labelPosition='center' />
                    </StepItem>
                    <StepItem>
                      <Text c='dimmed' size='sm'>
                        {t('pages.auth.login.step.password.providerHint', {})}
                      </Text>
                    </StepItem>
                    {oAuthButtons}
                  </>
                )}
              </form>
            ) : null}
          </StepCard>
        </div>
        <Captcha {...captcha.props} />
      </Stack>
    </AuthWrapper>
  );
}
