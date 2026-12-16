import { UseFormReturnType } from '@mantine/form';
import { z } from 'zod';
import { type FieldDef, FormEngine } from '@/elements/form-engine/index.ts';
import { ignorePasswordManagerProps } from '@/lib/passwordManager.ts';
import { adminBackupConfigurationPbsUpdateSchema } from '@/lib/schemas/admin/backupConfigurations.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import BackupProviderSection from './BackupProviderSection.tsx';

type PbsFormValues = z.infer<typeof adminBackupConfigurationPbsUpdateSchema>;

export default function BackupPBS({
  form,
  secretKept = false,
  encryptionKeyKept = false,
  encryptionPasswordKept = false,
  onRemove,
}: {
  form: UseFormReturnType<PbsFormValues>;
  secretKept?: boolean;
  encryptionKeyKept?: boolean;
  encryptionPasswordKept?: boolean;
  onRemove?: () => void;
}) {
  const { t } = useTranslations();

  const fields: FieldDef<PbsFormValues>[] = [
    {
      type: 'text',
      name: 'url',
      label: t('pages.admin.backupConfigurations.tabs.general.page.pbs.form.url', {}),
      required: true,
      props: { placeholder: 'https://pbs.example.com:8007' },
    },
    {
      type: 'text',
      name: 'datastore',
      label: t('pages.admin.backupConfigurations.tabs.general.page.pbs.form.datastore', {}),
      required: true,
    },
    {
      type: 'text',
      name: 'tokenId',
      label: t('pages.admin.backupConfigurations.tabs.general.page.pbs.form.tokenId', {}),
      required: true,
      props: { placeholder: 'root@pam!mytoken', ...ignorePasswordManagerProps },
    },
    {
      type: 'secret',
      name: 'tokenSecret',
      label: t('pages.admin.backupConfigurations.tabs.general.page.pbs.form.tokenSecret', {}),
      stored: secretKept,
      required: true,
    },
    {
      type: 'text',
      name: 'fingerprint',
      label: t('pages.admin.backupConfigurations.tabs.general.page.pbs.form.fingerprint', {}),
      description: t('pages.admin.backupConfigurations.tabs.general.page.pbs.form.fingerprintDescription', {}),
    },
    {
      type: 'text',
      name: 'namespace',
      label: t('pages.admin.backupConfigurations.tabs.general.page.pbs.form.namespace', {}),
    },
    {
      type: 'text',
      name: 'backupIdPrefix',
      label: t('pages.admin.backupConfigurations.tabs.general.page.pbs.form.backupIdPrefix', {}),
      props: { placeholder: 'calagopus' },
    },
    {
      type: 'secret',
      name: 'encryptionPassword',
      label: t('pages.admin.backupConfigurations.tabs.general.page.pbs.form.encryptionPassword', {}),
      description: t('pages.admin.backupConfigurations.tabs.general.page.pbs.form.encryptionPasswordDescription', {}),
      stored: encryptionPasswordKept,
      clearName: 'clearEncryptionPassword',
    },
    {
      type: 'secret',
      kind: 'textarea',
      name: 'encryptionKey',
      label: t('pages.admin.backupConfigurations.tabs.general.page.pbs.form.encryptionKey', {}),
      description: t('pages.admin.backupConfigurations.tabs.general.page.pbs.form.encryptionKeyDescription', {}),
      stored: encryptionKeyKept,
      clearName: 'clearEncryptionKey',
      rows: 6,
      colSpan: 'full',
    },
  ];

  return (
    <BackupProviderSection
      title={t('pages.admin.backupConfigurations.tabs.general.page.pbs.title', {})}
      onRemove={onRemove}
    >
      <FormEngine form={form} fields={fields} />
    </BackupProviderSection>
  );
}
