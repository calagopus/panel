import { z } from 'zod';
import { nullableString } from '@/lib/serialization/transformers.ts';
import { compressionType, secretInput, secretSet } from '../generic.ts';

const optionalFingerprint = z.preprocess(
  nullableString,
  z
    .string()
    .regex(
      /^(?:[0-9a-fA-F]{2}:){31}[0-9a-fA-F]{2}$|^[0-9a-fA-F]{64}$/,
      'Must be a SHA-256 fingerprint (64 hex characters, colons optional)',
    )
    .nullable(),
);

export const adminBackupConfigurationResticPruneJobSchema = z.object({
  cron: z.string().min(1),
  nodes: z.array(z.string()),
});

export const adminBackupConfigurationResticSchema = z.object({
  repository: z.string(),
  retryLockSeconds: z.number().min(0),
  environment: z.record(z.string(), secretSet),
  pruneJobs: z.array(adminBackupConfigurationResticPruneJobSchema),
});

export const adminBackupConfigurationS3Schema = z.object({
  accessKey: secretSet,
  secretKey: secretSet,
  bucket: z.string(),
  region: z.string(),
  endpoint: z.url({ protocol: /^https?$/ }),
  pathStyle: z.boolean(),
  compressionType: z.lazy(() => compressionType),
  partSize: z.number().min(0),
});

export const adminBackupConfigurationPbsSchema = z.object({
  url: z.url({ protocol: /^https?$/ }),
  datastore: z.string().min(1).max(255),
  namespace: z.preprocess(nullableString, z.string().max(255).nullable()),
  tokenId: z
    .string()
    .min(1)
    .max(255)
    .regex(
      /^[^\s:/!@]+@[A-Za-z][A-Za-z0-9._-]*![A-Za-z0-9._-]+$/,
      'Must be a Proxmox API token ID in the form user@realm!token-name',
    ),
  tokenSecret: secretSet,
  fingerprint: optionalFingerprint,
  encryptionKey: secretSet.nullable(),
  encryptionPassword: secretSet.nullable(),
  backupIdPrefix: z.preprocess(nullableString, z.string().max(255).nullable()),
});

export const adminBackupConfigurationKopiaSchema = z.object({
  url: z.url({ protocol: /^https?$/ }),
  username: z
    .string()
    .min(1)
    .max(255)
    .regex(/^[a-z0-9][a-z0-9._-]*@[a-z0-9][a-z0-9._-]*$/, 'Must be in the form user@host'),
  password: secretSet,
  fingerprint: optionalFingerprint,
  tags: z.record(z.string().min(1).max(255), z.string().min(1).max(255)),
});

export const adminBackupConfigurationResticUpdateSchema = adminBackupConfigurationResticSchema.extend({
  repository: z.string().min(3).max(255),
  environment: z.record(z.string(), z.preprocess(nullableString, z.string().nullable())),
});

export const adminBackupConfigurationS3UpdateSchema = adminBackupConfigurationS3Schema.extend({
  accessKey: secretInput(),
  secretKey: secretInput(),
  bucket: z.string().min(1).max(255),
  region: z.string().min(1).max(255),
});

export const adminBackupConfigurationPbsUpdateSchema = adminBackupConfigurationPbsSchema.extend({
  tokenSecret: secretInput(),
  encryptionKey: secretInput(4096).optional(),
  clearEncryptionKey: z.boolean().optional(),
  encryptionPassword: secretInput().optional(),
  clearEncryptionPassword: z.boolean().optional(),
});

export const adminBackupConfigurationKopiaUpdateSchema = adminBackupConfigurationKopiaSchema.extend({
  password: secretInput(),
});

const adminBackupConfigurationBackupConfigsSchema = z.object({
  s3: adminBackupConfigurationS3Schema.nullable(),
  restic: adminBackupConfigurationResticSchema.nullable(),
  pbs: adminBackupConfigurationPbsSchema.nullable(),
  kopia: adminBackupConfigurationKopiaSchema.nullable(),
});

const adminBackupConfigurationBackupConfigsUpdateSchema = z.object({
  s3: adminBackupConfigurationS3UpdateSchema.nullable(),
  restic: adminBackupConfigurationResticUpdateSchema.nullable(),
  pbs: adminBackupConfigurationPbsUpdateSchema.nullable(),
  kopia: adminBackupConfigurationKopiaUpdateSchema.nullable(),
});

export const adminBackupConfigurationSchema = z.looseObject({
  uuid: z.string(),
  name: z.string().min(1).max(255),
  description: z.preprocess(nullableString, z.string().max(1024).nullable()),
  maintenanceEnabled: z.boolean(),
  shared: z.boolean(),
  backupDisk: z.enum(['local', 's3', 'ddup-bak', 'btrfs', 'zfs', 'restic', 'proxmox-backup-server', 'kopia']),
  backupConfigs: adminBackupConfigurationBackupConfigsSchema.nullable(),
  created: z.coerce.date(),
});

export const adminBackupConfigurationRefSchema = adminBackupConfigurationSchema.pick({ uuid: true, name: true });

export const adminBackupConfigurationUpdateSchema = z.lazy(() =>
  adminBackupConfigurationSchema
    .omit({
      uuid: true,
      created: true,
    })
    .extend({
      backupConfigs: adminBackupConfigurationBackupConfigsUpdateSchema.nullable().optional(),
    }),
);

export const adminBackupConfigurationTestSchema = z.object({
  nodeUuid: z.string(),
  backupDisk: adminBackupConfigurationSchema.shape.backupDisk,
  backupConfigs: adminBackupConfigurationBackupConfigsUpdateSchema.nullable(),
});

export const adminBackupConfigurationTestResultSchema = z.object({
  successful: z.boolean(),
  durationMs: z.number(),
  error: z.string().nullable(),
});
