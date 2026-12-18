import { z } from 'zod';
import { type FieldDef } from '@/elements/form-engine/index.ts';
import { backupDiskLabelMapping } from '@/lib/enums.ts';
import { sameUrlOrigin } from '@/lib/network/url.ts';
import {
  adminBackupConfigurationKopiaUpdateSchema,
  adminBackupConfigurationPbsUpdateSchema,
  adminBackupConfigurationResticUpdateSchema,
  adminBackupConfigurationS3UpdateSchema,
  adminBackupConfigurationSchema,
  adminBackupConfigurationUpdateSchema,
} from '@/lib/schemas/admin/backupConfigurations.ts';
import { secretPatch, storedSecretsKept } from '@/lib/secrets.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type BackupConfigFormValues = Partial<z.infer<typeof adminBackupConfigurationUpdateSchema>>;

export const backupConfigurationEmptyFormValues: BackupConfigFormValues = {
  name: '',
  description: null,
  maintenanceEnabled: false,
  shared: false,
  backupDisk: 'local',
};

export const backupConfigurationS3EmptyFormValues: z.infer<typeof adminBackupConfigurationS3UpdateSchema> = {
  accessKey: null,
  secretKey: null,
  bucket: '',
  region: '',
  endpoint: '',
  compressionType: 'zstd',
  partSize: 1024 * 1024 * 1024,
  pathStyle: true,
};

export const backupConfigurationResticEmptyFormValues: z.infer<typeof adminBackupConfigurationResticUpdateSchema> = {
  repository: '',
  retryLockSeconds: 0,
  environment: {},
  pruneJobs: [],
};

export const backupConfigurationPbsEmptyFormValues: z.infer<typeof adminBackupConfigurationPbsUpdateSchema> = {
  url: '',
  datastore: '',
  namespace: '',
  tokenId: '',
  tokenSecret: null,
  fingerprint: '',
  encryptionKey: null,
  clearEncryptionKey: false,
  encryptionPassword: null,
  clearEncryptionPassword: false,
  backupIdPrefix: '',
};

export const backupConfigurationPbsFormValuesToPayload = ({
  clearEncryptionKey,
  clearEncryptionPassword,
  ...values
}: z.infer<typeof adminBackupConfigurationPbsUpdateSchema>): z.infer<
  typeof adminBackupConfigurationPbsUpdateSchema
> => ({
  ...values,
  encryptionKey: secretPatch(values.encryptionKey, clearEncryptionKey),
  encryptionPassword: secretPatch(values.encryptionPassword, clearEncryptionPassword),
});

export const backupConfigurationKopiaEmptyFormValues: z.infer<typeof adminBackupConfigurationKopiaUpdateSchema> = {
  url: '',
  username: '',
  password: null,
  fingerprint: '',
  tags: {},
};

export const backupConfigurationSecretEndpoints = {
  s3: { endpoint: sameUrlOrigin },
  restic: { repository: Object.is },
  pbs: { url: sameUrlOrigin },
  kopia: { url: sameUrlOrigin },
};

const requireSecret = (ctx: z.core.$RefinementCtx, value: string | null, ...path: string[]) => {
  if (value) return;

  ctx.addIssue({ code: 'too_small', origin: 'string', minimum: 1, inclusive: true, input: value, path });
};

export const backupConfigurationProviderSchemas = (
  stored: z.infer<typeof adminBackupConfigurationSchema>['backupConfigs'] | undefined,
) => ({
  s3: adminBackupConfigurationS3UpdateSchema.superRefine((values, ctx) => {
    if (storedSecretsKept(stored?.s3, values, backupConfigurationSecretEndpoints.s3)) return;

    requireSecret(ctx, values.accessKey, 'accessKey');
    requireSecret(ctx, values.secretKey, 'secretKey');
  }),
  restic: adminBackupConfigurationResticUpdateSchema.superRefine((values, ctx) => {
    const kept = storedSecretsKept(stored?.restic, values, backupConfigurationSecretEndpoints.restic);

    for (const [key, value] of Object.entries(values.environment)) {
      if (kept && stored?.restic?.environment[key]) continue;

      requireSecret(ctx, value, 'environment', key);
    }
  }),
  pbs: adminBackupConfigurationPbsUpdateSchema.superRefine((values, ctx) => {
    if (storedSecretsKept(stored?.pbs, values, backupConfigurationSecretEndpoints.pbs)) return;

    requireSecret(ctx, values.tokenSecret, 'tokenSecret');
  }),
  kopia: adminBackupConfigurationKopiaUpdateSchema.superRefine((values, ctx) => {
    if (storedSecretsKept(stored?.kopia, values, backupConfigurationSecretEndpoints.kopia)) return;

    requireSecret(ctx, values.password, 'password');
  }),
});

export const backupConfigurationToFormValues = (
  backupConfiguration: z.infer<typeof adminBackupConfigurationSchema>,
): BackupConfigFormValues => ({
  name: backupConfiguration.name,
  description: backupConfiguration.description,
  maintenanceEnabled: backupConfiguration.maintenanceEnabled,
  shared: backupConfiguration.shared,
  backupDisk: backupConfiguration.backupDisk,
});

export function useBackupConfigurationFormFields(): FieldDef<BackupConfigFormValues>[] {
  const { t } = useTranslations();

  return [
    { type: 'text', name: 'name', label: t('common.form.name', {}), required: true },
    {
      type: 'select',
      name: 'backupDisk',
      label: t('pages.admin.backupConfigurations.tabs.general.page.form.backupDisk', {}),
      required: true,
      options: Object.entries(backupDiskLabelMapping).map(([value, label]) => ({ value, label })),
    },
    { type: 'textarea', name: 'description', label: t('common.form.description', {}), rows: 3, colSpan: 'full' },
    {
      type: 'switch',
      name: 'maintenanceEnabled',
      label: t('common.form.maintenanceEnabled', {}),
      description: t('pages.admin.backupConfigurations.tabs.general.page.form.maintenanceEnabledDescription', {}),
    },
    {
      type: 'switch',
      name: 'shared',
      label: t('pages.admin.backupConfigurations.tabs.general.page.form.shared', {}),
      description: t('pages.admin.backupConfigurations.tabs.general.page.form.sharedDescription', {}),
    },
  ];
}
