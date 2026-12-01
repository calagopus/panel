import { faExclamationTriangle, faFingerprint, faLock, faUser } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { AnimatePresence, LazyMotion, m } from 'motion/react';
import { startTransition, useEffect, useState } from 'react';
import { NavLink, useNavigate, useSearchParams } from 'react-router';
import { z } from 'zod';
import getDiscoverableSecurityKeyChallenge from '@/api/auth/getDiscoverableSecurityKeyChallenge.ts';
import getOAuthProviders from '@/api/auth/getOAuthProviders.ts';
import getSecurityKeys from '@/api/auth/getSecurityKeys.ts';
import login from '@/api/auth/login.ts';
import postDiscoverableSecurityKeyChallenge from '@/api/auth/postDiscoverableSecurityKeyChallenge.ts';
import postSecurityKeyChallenge from '@/api/auth/postSecurityKeyChallenge.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import Button from '@/elements/buttons/Button.tsx';
import Captcha, { useCaptcha } from '@/elements/captcha/Captcha.tsx';
import Card from '@/elements/data-display/Card.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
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
import Text from '@/elements/typography/Text.tsx';
import Title from '@/elements/typography/Title.tsx';
import { webauthnErrorMessage } from '@/lib/auth/webauthn.ts';
import { authPasswordSchema, authUsernameSchema } from '@/lib/schemas/auth.ts';
import { oAuthProviderSchema } from '@/lib/schemas/generic.ts';
import { liveValidation } from '@/plugins/form/liveValidation.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import AuthWrapper from './AuthWrapper.tsx';
import OAuthProviderButton from './OAuthProviderButton.tsx';

const loadMotionFeatures = () => import('@/lib/motionFeatures.ts').then((module) => module.default);

export default function Login() {
  const { doLogin } = useAuth();
  const settings = useGlobalStore((state) => state.settings);
  const timeOffset = useGlobalStore((state) => state.timeOffset);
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

  const webauthnEnabled = settings.webauthn?.enabled !== false && window.isSecureContext;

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
        default:
          setError(t('pages.auth.login.error.oauthFailed', { code: error }));
          break;
      }

      searchParams.delete('error');
      setSearchParams(searchParams);
    }
  }, [searchParams]);

  const doSubmitUsername = () => {
    if (!usernameForm.values.username) {
      setError(t('pages.auth.login.error.usernameRequired', {}));
      return;
    }

    if (!webauthnEnabled) {
      setStep('password');
      return;
    }

    setLoading(true);
    setError('');

    getSecurityKeys(usernameForm.values.username)
      .then((keys) => {
        if (keys.options.publicKey?.allowCredentials?.length === 0) {
          if (!settings.app.passwordLoginEnabled) {
            setError(t('pages.auth.login.error.passwordLoginDisabled', {}));
            return;
          }

          setStep('password');
        } else {
          startTransition(() => {
            setPasskeyUuid(keys.uuid);
            setPasskeyOptions(keys.options);
            setStep('passkey');
          });
        }
      })
      .catch((err) => {
        setError(err.message);
      })
      .finally(() => setLoading(false));
  };

  const runPasskeyAuth = async (
    getChallenge: () => Promise<{ uuid: string; options?: CredentialRequestOptions }>,
    submit: (uuid: string, credential: PublicKeyCredential) => Promise<{ user: Parameters<typeof doLogin>[0] }>,
    dismissedMessage: string,
  ) => {
    if (!window.navigator.credentials) {
      setError(t('pages.auth.login.passkey.error.notSupported', {}));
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

        navigate(`/auth/login/checkpoint?data=${authInfo}`);
      } else {
        doLogin(response.user);
      }
    } catch (err) {
      const message = httpErrorToHuman(err);
      if (message === 'password login is disabled for this account') {
        setError(t('pages.auth.login.error.accountPasswordLoginDisabled', {}));
        if (passkeyUuid) setStep('passkey');
      } else {
        setError(message);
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

  const passkeyCeremonyActive = passkeyState !== 'idle';
  const discoverableCeremonyActive = step === 'username' && passkeyCeremonyActive;

  const oAuthButtons =
    oAuthProviders.length > 3 ? (
      <Button variant='light' onClick={() => navigate('/auth/login/oauth')} size='md' fullWidth>
        {t('pages.auth.login.step.username.button.oauthLogin', {})}
      </Button>
    ) : (
      oAuthProviders.map((oAuthProvider) => (
        <OAuthProviderButton key={oAuthProvider.uuid} oAuthProvider={oAuthProvider} />
      ))
    );

  return (
    <AuthWrapper registry={window.extensionContext.extensionRegistry.pages.auth.login.container}>
      <div className='flex flex-col space-y-4 mb-4 w-full'>
        {Math.abs(timeOffset) > 5000 && (
          <Alert icon={faExclamationTriangle} color='yellow' title={t('common.alert.warning', {})}>
            {t('common.alert.clockOffset', {
              offset: String(Math.round(timeOffset / 1000)),
            })}
          </Alert>
        )}
        {![settings.app.url, ...settings.app.additionalUrls].includes(window.location.origin) && (
          <Alert icon={faExclamationTriangle} color='yellow' title={t('common.alert.warning', {})}>
            {t('pages.auth.alert.urlMismatch', {
              appUrl: settings.app.url,
              currentUrl: window.location.origin,
            }).md()}
          </Alert>
        )}
        {error && (
          <Alert
            icon={faExclamationTriangle}
            color='red'
            title={t('common.alert.error', {})}
            onClose={() => setError('')}
            withCloseButton
          >
            {error}
          </Alert>
        )}
      </div>

      <Stack className='w-full'>
        <LazyMotion features={loadMotionFeatures}>
          <AnimatePresence mode='wait' initial={false}>
            <m.div
              key={discoverableCeremonyActive ? 'username-passkey' : step}
              className='flex flex-col gap-(--mantine-spacing-md)'
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            >
              {discoverableCeremonyActive ? (
                <>
                  <div>
                    <Title order={2}>{t('pages.auth.login.step.username.button.passkeyLogin', {})}</Title>
                    <Text c='dimmed'>{t('pages.auth.login.step.username.passkeySubtitle', {})}</Text>
                  </div>
                  <Card>{passkeyAnimation}</Card>
                </>
              ) : step === 'username' ? (
                <>
                  <div>
                    <Title order={2}>{t('pages.auth.login.step.username.title', {})}</Title>
                    <Text c='dimmed'>
                      {settings.app.passwordLoginEnabled || webauthnEnabled
                        ? t('pages.auth.login.step.username.subtitle', {})
                        : t('pages.auth.login.step.username.subtitleProviderOnly', {})}
                    </Text>
                  </div>
                  <Card>
                    <form onSubmit={usernameForm.onSubmit(() => doSubmitUsername())}>
                      <Stack>
                        {(settings.app.passwordLoginEnabled || webauthnEnabled) && (
                          <>
                            <div className='flex flex-col gap-1'>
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
                                <NavLink className='text-(--mantine-color-dimmed)' to='/auth/forgot-password'>
                                  {t('pages.auth.login.step.username.link.forgotPassword', {})}
                                </NavLink>
                              )}
                            </div>
                            <Button
                              type='submit'
                              disabled={!usernameForm.isValid()}
                              loading={loading}
                              size='md'
                              fullWidth
                            >
                              {t('common.button.continue', {})}
                            </Button>

                            {(oAuthProviders.length > 0 ||
                              (webauthnEnabled && settings.webauthn?.allowDiscoverable !== false)) && (
                              <Divider label={t('common.divider.or', {})} labelPosition='center' />
                            )}
                          </>
                        )}

                        {webauthnEnabled && settings.webauthn?.allowDiscoverable !== false && (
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
                        )}

                        {oAuthButtons}
                        {settings.app.registrationEnabled && settings.app.passwordLoginEnabled && (
                          <NavLink
                            to='/auth/register'
                            className='text-(--mantine-color-dimmed) flex gap-1 items-center'
                          >
                            {t('pages.auth.login.step.username.link.notRegistered', {})}{' '}
                            <p>{t('pages.auth.login.step.username.link.createAccount', {})}</p>
                          </NavLink>
                        )}
                      </Stack>
                    </form>
                  </Card>
                </>
              ) : step === 'passkey' ? (
                <>
                  <div>
                    <Title order={2}>{t('pages.auth.login.step.passkey.title', {})}</Title>
                    <Text c='dimmed'>
                      {t('pages.auth.login.step.passkey.subtitle', {
                        username: usernameForm.values.username,
                      })}
                    </Text>
                  </div>
                  <Card>
                    <Stack>
                      {passkeyAnimation}

                      <Button
                        onClick={doPasskeyAuth}
                        loading={loading}
                        leftSection={<FontAwesomeIcon icon={faFingerprint} />}
                        size='md'
                        fullWidth
                      >
                        {t('pages.auth.login.step.passkey.button.usePasskey', {})}
                      </Button>

                      <Divider label={t('common.divider.or', {})} labelPosition='center' />

                      {settings.app.passwordLoginEnabled && (
                        <Button
                          variant='light'
                          onClick={() => setStep('password')}
                          disabled={passkeyCeremonyActive}
                          size='md'
                          fullWidth
                        >
                          {t('pages.auth.login.step.passkey.button.usePassword', {})}
                        </Button>
                      )}
                      <Button
                        variant='light'
                        onClick={() => setStep('username')}
                        disabled={passkeyCeremonyActive}
                        size='md'
                        fullWidth
                      >
                        {t('common.button.back', {})}
                      </Button>
                    </Stack>
                  </Card>
                </>
              ) : step === 'password' ? (
                <>
                  <div>
                    <Title order={2}>{t('pages.auth.login.step.password.title', {})}</Title>
                    <Text c='dimmed'>
                      {t('pages.auth.login.step.password.subtitle', {
                        username: usernameForm.values.username,
                      })}
                    </Text>
                  </div>
                  <Card>
                    <form
                      onSubmit={passwordForm.onSubmit(() => {
                        if (captcha.isValid) {
                          doSubmitPassword();
                        }
                      })}
                    >
                      <Stack>
                        <HiddenUsernameInput username={usernameForm.values.username} />
                        <PasswordInput
                          label={t('common.form.password', {})}
                          placeholder={t('pages.auth.login.step.password.form.passwordPlaceholder', {})}
                          autoComplete='current-password'
                          leftSection={<FontAwesomeIcon icon={faLock} />}
                          size='md'
                          autoFocus
                          {...passwordForm.getInputProps('password')}
                        />
                        <Button
                          type='submit'
                          disabled={!passwordForm.isValid() || (!captcha.isValid && !loading)}
                          loading={loading}
                          size='md'
                          fullWidth
                        >
                          {t('pages.auth.login.step.password.button.signIn', {})}
                        </Button>

                        <Divider label={t('common.divider.or', {})} labelPosition='center' />

                        <Button variant='light' onClick={() => navigate('/auth/forgot-password')} size='md' fullWidth>
                          {t('pages.auth.login.step.password.button.forgotPassword', {})}
                        </Button>
                        <Button variant='light' onClick={() => setStep('username')} size='md' fullWidth>
                          {t('common.button.back', {})}
                        </Button>

                        {oAuthProviders.length > 0 && (
                          <>
                            <Divider label={t('common.divider.or', {})} labelPosition='center' />
                            <Text c='dimmed' size='sm'>
                              {t('pages.auth.login.step.password.providerHint', {})}
                            </Text>
                            {oAuthButtons}
                          </>
                        )}
                      </Stack>
                    </form>
                  </Card>
                </>
              ) : null}
            </m.div>
          </AnimatePresence>
        </LazyMotion>
        <Captcha {...captcha.props} />
      </Stack>
    </AuthWrapper>
  );
}
