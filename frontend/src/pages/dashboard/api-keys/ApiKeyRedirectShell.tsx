import { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { httpErrorToHuman } from '@/api/axios.ts';
import Button from '@/elements/buttons/Button.tsx';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import Card from '@/elements/data-display/Card.tsx';
import ErrorState from '@/elements/feedback/ErrorState.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Text from '@/elements/typography/Text.tsx';
import { useAvailablePermissions } from '@/plugins/useAvailablePermissions.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function ApiKeyRedirectShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const { loading, initialLoading, error, refetch } = useAvailablePermissions();

  return (
    <AccountContentContainer title={title} subtitle={subtitle}>
      {error ? (
        <ErrorState error={httpErrorToHuman(error)} onRetry={refetch} retrying={loading} />
      ) : initialLoading ? (
        <Spinner.Centered />
      ) : (
        children
      )}
    </AccountContentContainer>
  );
}

export function ApiKeyRedirectDone({ message, children }: { message: string; children?: ReactNode }) {
  const { t } = useTranslations();
  const navigate = useNavigate();

  return (
    <Card>
      <Stack align='flex-start'>
        <Text>{message}</Text>
        {children}
        <Button onClick={() => navigate('/account/api-keys')}>
          {t('pages.account.apiKeys.create.button.goToApiKeys', {})}
        </Button>
      </Stack>
    </Card>
  );
}
