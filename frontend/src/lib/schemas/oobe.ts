import { z } from 'zod';
import { adminServerFeatureLimitsSchema, adminServerLimitsSchema } from '@/lib/schemas/admin/servers.ts';
import { usernameSchema } from '@/lib/schemas/rules.ts';
import { nullableString } from '@/lib/serialization/transformers.ts';
import { hostnameInputSchema } from './generic.ts';

export const oobeStepKey = z
  .enum(['register', 'configuration', 'repositories', 'location', 'node', 'nodeconfiguration', 'server', 'finished'])
  .nullable();

export const oobeConfigurationSchema = z.object({
  applicationName: z.string().min(3).max(255),
  applicationLanguage: z.string(),
  applicationUrl: z.url({ protocol: /^https?$/ }),
  applicationRegistration: z.boolean(),
  applicationSecurityKeys: z.boolean(),
});

export const oobeLocationSchema = z.object({
  locationName: z.string().min(3).max(255),
  locationFlag: z.preprocess(nullableString, z.string().lowercase().length(2).nullable()),
  backupName: z.string().min(3).max(255),
  backupDisk: z.enum(['local', 's3', 'ddup-bak', 'btrfs', 'zfs', 'restic', 'proxmox-backup-server', 'kopia']),
});

export const oobeLoginSchema = z.object({
  username: z.string(),
  password: z.string().max(512),
});

export const oobeNodeSchema = z.object({
  name: z.string().min(3).max(255),
  publicUrl: z.preprocess(
    nullableString,
    z
      .url({ protocol: /^https?$/ })
      .min(3)
      .max(255)
      .nullable(),
  ),
  url: z
    .url({ protocol: /^https?$/ })
    .min(3)
    .max(255),
  sftpHost: z.preprocess(nullableString, hostnameInputSchema.nullable()),
  sftpPort: z.number().min(1).max(65535),
  memory: z.number(),
  disk: z.number(),
});

export const oobeRegister = z
  .object({
    username: usernameSchema,
    email: z.email(),
    nameFirst: z.preprocess(nullableString, z.string().min(1).max(255).nullable()),
    nameLast: z.preprocess(nullableString, z.string().min(1).max(255).nullable()),
    password: z.string().min(8).max(512),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const oobeServerSchema = z.object({
  nestName: z.preprocess(nullableString, z.string().min(3).max(255).nullable()),
  name: z.string().min(3).max(255),
  limits: z.lazy(() =>
    adminServerLimitsSchema.omit({
      memoryOverhead: true,
      ioWeight: true,
    }),
  ),
  image: z.string().min(2).max(255),
  startOnCompletion: z.boolean(),
  featureLimits: z.lazy(() => adminServerFeatureLimitsSchema),
  allocationUuid: z.uuid().nullable(),
  allocationUuids: z.array(z.uuid()),
});
