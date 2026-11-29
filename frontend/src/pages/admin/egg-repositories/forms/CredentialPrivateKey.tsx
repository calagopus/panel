import { UseFormReturnType } from '@mantine/form';
import { z } from 'zod';
import { type FieldDef, FormEngine } from '@/elements/form-engine/index.ts';
import { ignorePasswordManagerProps } from '@/lib/passwordManager.ts';
import { adminEggRepositoryCredentialsPrivateKeyUpdateSchema } from '@/lib/schemas/admin/eggRepositories.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type CredentialsValues = { credentials: z.infer<typeof adminEggRepositoryCredentialsPrivateKeyUpdateSchema> };
type CredentialsForm = UseFormReturnType<CredentialsValues>;

export default function CredentialPrivateKey({
  form,
  secretKept = false,
  passphraseKept = false,
}: {
  form: CredentialsForm;
  secretKept?: boolean;
  passphraseKept?: boolean;
}) {
  const { t } = useTranslations();

  const fields: FieldDef<CredentialsValues>[] = [
    {
      type: 'text',
      name: 'credentials.username',
      label: t('common.form.username', {}),
      required: true,
      props: ignorePasswordManagerProps,
    },
    {
      type: 'secret',
      name: 'credentials.passphrase',
      label: t('pages.admin.eggRepositories.tabs.general.page.form.passphrase', {}),
      stored: passphraseKept,
      clearName: 'credentials.clearPassphrase',
    },
    {
      type: 'secret',
      kind: 'textarea',
      name: 'credentials.privateKey',
      label: t('pages.admin.eggRepositories.tabs.general.page.form.privateKey', {}),
      stored: secretKept,
      required: true,
      rows: 8,
      colSpan: 'full',
      props: { placeholder: '-----BEGIN OPENSSH PRIVATE KEY-----' },
    },
  ];

  return <FormEngine id='admin.eggRepositories.credentialPrivateKey' form={form} fields={fields} className='mt-4' />;
}
