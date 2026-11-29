import { UseFormReturnType } from '@mantine/form';
import { z } from 'zod';
import SecretInput from '@/elements/input/SecretInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import { adminDatabaseCredentialsConnectionStringUpdateSchema } from '@/lib/schemas/admin/databaseHosts.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function CredentialConnectionString({
  form,
  secretKept = false,
}: {
  form: UseFormReturnType<{ credentials: z.infer<typeof adminDatabaseCredentialsConnectionStringUpdateSchema> }>;
  secretKept?: boolean;
}) {
  const { t } = useTranslations();

  return (
    <Stack mt='md'>
      <SecretInput
        withAsterisk={!secretKept}
        label={t('pages.admin.databaseHosts.tabs.general.page.form.connectionString', {})}
        stored={secretKept}
        placeholder='mysql://username:password@host:port'
        key={form.key('credentials.connectionString')}
        {...form.getInputProps('credentials.connectionString')}
      />
    </Stack>
  );
}
