import { faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import getOAuthProviders from '@/api/auth/getOAuthProviders.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import OAuthProviderButton, { isGitHubOAuthProvider } from '@/elements/auth/OAuthProviderButton.tsx';
import Button from '@/elements/buttons/Button.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import Divider from '@/elements/layout/Divider.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import { StepItem } from '@/elements/motion/StepMotion.tsx';
import { oAuthProviderSchema } from '@/lib/schemas/generic.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { authRouteState, StepCard, StepHeader, useRouteDirection } from '../AuthMotion.tsx';
import AuthWrapper from '../AuthWrapper.tsx';

export default function LoginOAuth() {
  const { t } = useTranslations();
  const navigate = useNavigate();
  const direction = useRouteDirection();

  const [error, setError] = useState('');
  const [oAuthProviders, setOAuthProviders] = useState<z.infer<typeof oAuthProviderSchema>[]>([]);

  useEffect(() => {
    getOAuthProviders()
      .then((oAuthProviders) => {
        setOAuthProviders(oAuthProviders.filter((provider) => !isGitHubOAuthProvider(provider)));
      })
      .catch((err) => setError(httpErrorToHuman(err)));
  }, []);

  return (
    <AuthWrapper registry={window.extensionContext.extensionRegistry.pages.auth.oauth.container}>
      <Stack className='w-full'>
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

        <StepHeader
          stepKey='oauth'
          direction={direction}
          title={t('pages.auth.oauth.title', {})}
          subtitle={t('pages.auth.oauth.subtitle', {})}
        />

        <StepCard stepKey='oauth' direction={direction}>
          <div className='flex flex-col gap-(--mantine-spacing-md)'>
            {oAuthProviders.map((oAuthProvider) => (
              <StepItem key={oAuthProvider.uuid}>
                <OAuthProviderButton oAuthProvider={oAuthProvider} />
              </StepItem>
            ))}

            <StepItem>
              <Divider label={t('common.divider.or', {})} labelPosition='center' />
            </StepItem>

            <StepItem>
              <Button
                variant='light'
                onClick={() => navigate('/auth/login', { state: authRouteState(-1) })}
                size='md'
                fullWidth
              >
                {t('common.button.back', {})}
              </Button>
            </StepItem>
          </div>
        </StepCard>
      </Stack>
    </AuthWrapper>
  );
}
