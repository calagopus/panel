import { faAddressCard, faGlobe } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import getSettings from '@/api/admin/settings/getSettings.ts';
import updateApplicationSettings from '@/api/admin/settings/updateApplicationSettings.ts';
import updateWebauthnSettings from '@/api/admin/settings/updateWebauthnSettings.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import updateAccount from '@/api/me/account/updateAccount.ts';
import AlertError from '@/elements/alerts/AlertError.tsx';
import Button from '@/elements/buttons/Button.tsx';
import Card from '@/elements/data-display/Card.tsx';
import Select from '@/elements/input/Select.tsx';
import Switch from '@/elements/input/Switch.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Title from '@/elements/typography/Title.tsx';
import { isIP } from '@/lib/network/ip.ts';
import { oobeConfigurationSchema } from '@/lib/schemas/oobe.ts';
import { liveValidation } from '@/plugins/form/liveValidation.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { OobeComponentProps } from '@/routers/OobeRouter.tsx';
import { useGlobalStore } from '@/stores/global.ts';

// Security keys need a secure context and an rp id that is a real domain, so an http origin
// other than localhost, or any ip literal, cannot host them no matter how they are configured.
function relyingParty(applicationUrl: string): { rpId: string; rpOrigin: string } | null {
  let url: URL;
  try {
    url = new URL(applicationUrl);
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' && url.hostname !== 'localhost') return null;

  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(hostname)) return null;

  return { rpId: hostname, rpOrigin: url.origin };
}

export default function OobeConfiguration({ onNext }: OobeComponentProps) {
  const { t, setLanguage } = useTranslations();
  const languages = useGlobalStore((state) => state.languages);
  const { user, setUser } = useAuth();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [captchaConfigured, setCaptchaConfigured] = useState(false);

  const form = useForm<z.infer<typeof oobeConfigurationSchema>>({
    initialValues: {
      applicationName: '',
      applicationLanguage: 'en',
      applicationUrl: '',
      applicationRegistration: false,
      applicationSecurityKeys: true,
    },
    ...liveValidation,
    validate: zod4Resolver(oobeConfigurationSchema),
  });

  useEffect(() => {
    setLoading(true);

    getSettings()
      .then((settings) => {
        setCaptchaConfigured(settings.captchaProvider.type !== 'none');
        form.setValues({
          applicationName: settings.app.name,
          applicationLanguage: settings.app.language,
          applicationUrl: window.location.origin,
          applicationRegistration: false,
        });
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setLanguage(form.values.applicationLanguage);
  }, [form.values.applicationLanguage]);

  const webauthn = relyingParty(form.values.applicationUrl);

  const onSubmit = async () => {
    setLoading(true);

    updateApplicationSettings({
      name: form.values.applicationName,
      icon: '/icon.svg',
      iconLight: null,
      banner: null,
      bannerLight: null,
      language: form.values.applicationLanguage,
      url: form.values.applicationUrl,
      additionalUrls: [],
      twoFactorRequirement: 'none',
      emailTwoFactorEnabled: false,
      twoFactorAcceptedMethods: ['totp', 'security_key'],
      emailVerificationRequired: false,
      emailVerificationRequiredForCredentials: false,
      sessionCookie: 'calagopus_session',
      sessionDurationSeconds: 7 * 24 * 3600,
      reauthenticationWindowSeconds: 600,
      telemetryEnabled: true,
      registrationEnabled: form.values.applicationRegistration,
      passwordLoginEnabled: true,
    })
      .then(() =>
        updateWebauthnSettings({
          enabled: webauthn !== null && form.values.applicationSecurityKeys,
          allowDiscoverable: true,
          rpId: webauthn?.rpId ?? 'localhost',
          rpOrigin: webauthn?.rpOrigin ?? 'http://localhost',
          authenticationTimeoutSeconds: 300,
          registrationTimeoutSeconds: 300,
        }),
      )
      .then(() => {
        onNext();
      })
      .catch((msg) => {
        setError(httpErrorToHuman(msg));
      })
      .finally(() => setLoading(false));

    if (form.values.applicationLanguage !== 'en') {
      updateAccount({
        language: form.values.applicationLanguage,
      }).catch((msg) => {
        console.error('Failed to update account language', msg);
      });

      setUser({ ...user!, language: form.values.applicationLanguage });
    }
  };

  return (
    <Stack gap='lg'>
      <Title order={2}>{t('pages.oobe.configuration.title', {})}</Title>

      {error && <AlertError error={error} setError={setError} />}

      <form onSubmit={form.onSubmit(() => onSubmit())}>
        <Stack gap='xl'>
          <div className='flex flex-col gap-4'>
            <div className='flex flex-col md:flex-row gap-2 '>
              <TextInput
                label={t('pages.oobe.configuration.form.applicationName', {})}
                placeholder={t('pages.oobe.configuration.form.applicationNamePlaceholder', {})}
                leftSection={<FontAwesomeIcon icon={faAddressCard} size='sm' />}
                className='flex-1'
                required
                {...form.getInputProps('applicationName')}
              />
              <Select
                withAsterisk
                label={t('common.form.language', {})}
                placeholder={t('common.form.language', {})}
                data={languages.map((language) => ({
                  label: new Intl.DisplayNames([language], { type: 'language' }).of(language) ?? language,
                  value: language,
                }))}
                className='flex-1'
                {...form.getInputProps('applicationLanguage')}
              />
            </div>
            <TextInput
              label={t('pages.oobe.configuration.form.applicationUrl', {})}
              placeholder='https://calagop.us'
              leftSection={<FontAwesomeIcon icon={faGlobe} size='sm' />}
              required
              {...form.getInputProps('applicationUrl')}
            />
            <Card>
              <Stack>
                <Switch
                  label={t('pages.oobe.configuration.form.registration', {})}
                  description={
                    form.values.applicationRegistration && !captchaConfigured
                      ? t('pages.oobe.configuration.form.registrationDescriptionNoCaptcha', {})
                      : t('pages.oobe.configuration.form.registrationDescription', {})
                  }
                  {...form.getInputProps('applicationRegistration', { type: 'checkbox' })}
                />
                {webauthn && (
                  <Switch
                    label={t('pages.oobe.configuration.form.securityKeys', {})}
                    description={t('pages.oobe.configuration.form.securityKeysDescription', {
                      rpId: webauthn.rpId,
                    })}
                    {...form.getInputProps('applicationSecurityKeys', { type: 'checkbox' })}
                  />
                )}
              </Stack>
            </Card>
          </div>

          <Button type='submit' className='md:max-w-fit md:ml-auto' disabled={!form.isValid()} loading={loading}>
            {t('pages.oobe.configuration.button.submit', {})}
          </Button>
        </Stack>
      </form>
    </Stack>
  );
}
