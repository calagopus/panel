import { z } from 'zod';
import { adminBackupConfigurationRefSchema } from '@/lib/schemas/admin/backupConfigurations.ts';
import { adminDatabaseAgentHostSchema } from '@/lib/schemas/admin/databaseAgentHosts.ts';
import { adminDatabaseAgentTemplateSchema } from '@/lib/schemas/admin/databaseAgentTemplates.ts';
import { adminDatabaseHostSchema } from '@/lib/schemas/admin/databaseHosts.ts';
import { adminDeviceSchema } from '@/lib/schemas/admin/devices.ts';
import { adminEggRefSchema } from '@/lib/schemas/admin/eggs.ts';
import { adminMountSchema } from '@/lib/schemas/admin/mounts.ts';
import { adminNestRefSchema } from '@/lib/schemas/admin/nests.ts';
import { adminNodeRefSchema, adminNodeSummarySchema } from '@/lib/schemas/admin/nodes.ts';
import { adminFullUserSchema, adminUserRefSchema } from '@/lib/schemas/admin/users.ts';
import { serverBackupRetentionStatusSchema } from '@/lib/schemas/backupRetention.ts';
import { databaseAgentType, databaseType } from '@/lib/schemas/generic.ts';
import { serverAllocationSchema } from '@/lib/schemas/server/allocations.ts';
import { serverBackupKind } from '@/lib/schemas/server/backups.ts';
import { serverAutostartBehavior, serverStatus } from '@/lib/schemas/server/server.ts';
import { serverTrashSettingsSchema } from '@/lib/schemas/server/settings.ts';
import { userTeamRefSchema } from '@/lib/schemas/user/teams.ts';
import { nullableNumber, nullableString } from '@/lib/serialization/transformers.ts';

export const adminServerLimitsSchema = z.object({
  cpu: z.number().min(0),
  memory: z.number().min(0),
  memoryOverhead: z.number().min(0),
  swap: z.number().min(-1),
  disk: z.number().min(0),
  ioWeight: z.preprocess(nullableNumber, z.number().min(0).max(1000).nullable()),
  bandwidth: z.object({ upload: z.number().min(0), download: z.number().min(0) }).optional(),
});

export const adminServerFeatureLimitsSchema = z.looseObject({
  allocations: z.number().min(0),
  databases: z.number().min(0),
  backups: z.number().min(0),
  schedules: z.number().min(0),
});

export const adminServerSchema = z.looseObject({
  uuid: z.string(),
  uuidShort: z.string(),
  externalId: z.preprocess(nullableString, z.string().max(255).nullable()),
  allocation: z.lazy(() => serverAllocationSchema).nullable(),
  node: z.lazy(() => adminNodeSummarySchema),
  owner: z.lazy(() => adminFullUserSchema),
  team: userTeamRefSchema.nullable(),
  egg: z.lazy(() => adminEggRefSchema),
  backupConfiguration: z.lazy(() => adminBackupConfigurationRefSchema).nullable(),
  nest: z.lazy(() => adminNestRefSchema),
  status: z.lazy(() => serverStatus).nullable(),
  isSuspended: z.boolean(),
  isTransferring: z.boolean(),
  name: z.string().min(1).max(255),
  description: z.preprocess(nullableString, z.string().max(1024).nullable()),
  limits: z.lazy(() => adminServerLimitsSchema),
  pinnedCpus: z.array(z.number().int().min(0)),
  featureLimits: z.lazy(() => adminServerFeatureLimitsSchema),
  startup: z.string().min(1).max(8192),
  image: z.string().min(2).max(255),
  labels: z.record(z.string(), z.string()),
  autoKill: z.object({
    enabled: z.boolean(),
    seconds: z.number(),
  }),
  autoStartBehavior: z.lazy(() => serverAutostartBehavior),
  timezone: z.preprocess(nullableString, z.string().nullable()),
  trash: serverTrashSettingsSchema.nullable(),
  trashDefaults: serverTrashSettingsSchema,
  hugepagesPassthroughEnabled: z.boolean(),
  kvmPassthroughEnabled: z.boolean(),
  created: z.coerce.date(),
});

export const adminServerSummarySchema = z.looseObject({
  uuid: z.string(),
  node: z.lazy(() => adminNodeRefSchema),
  owner: z.lazy(() => adminUserRefSchema),
  name: z.string(),
});

const adminServerBaseOmit = adminServerSchema.omit({
  uuid: true,
  uuidShort: true,
  allocation: true,
  node: true,
  owner: true,
  team: true,
  egg: true,
  backupConfiguration: true,
  nest: true,
  status: true,
  isSuspended: true,
  isTransferring: true,
  autoKill: true,
  autoStartBehavior: true,
  trash: true,
  trashDefaults: true,
  created: true,
});

export const adminServerCreateSchema = z.lazy(() =>
  adminServerBaseOmit.extend({
    name: z.string().min(3).max(255),
    startOnCompletion: z.boolean(),
    skipInstaller: z.boolean(),
    nodeUuid: z.string(),
    ownerUuid: z.uuid(),
    eggUuid: z.uuid(),
    backupConfigurationUuid: z.uuid().nullable(),
    allocationUuid: z.uuid().nullable(),
    allocationUuids: z.array(z.uuid()),
    variables: z.array(
      z.object({
        envVariable: z.string().min(1).max(255),
        value: z.string().max(4096),
      }),
    ),
  }),
);

export const adminServerDeploymentSchema = z.object({
  locationUuids: z.array(z.uuid()).min(1),
  allowOverallocation: z.boolean(),
  suspensionPenalty: z.number().min(0).max(1),
  randomness: z.number().min(0).max(1),
});

export const adminServerCreateFormSchema = z.lazy(() =>
  adminServerCreateSchema
    .unwrap()
    .extend({
      deployment: adminServerDeploymentSchema.nullable(),
    })
    .refine((data) => !!data.deployment || !!data.nodeUuid, {
      message: 'A node is required',
      path: ['nodeUuid'],
    }),
);

export const adminServerDeploySchema = z.lazy(() =>
  adminServerCreateSchema.unwrap().omit({ nodeUuid: true, allocationUuid: true, allocationUuids: true }).extend({
    deployment: adminServerDeploymentSchema,
  }),
);

export const adminServerUpdateSchema = z.lazy(() =>
  adminServerBaseOmit.extend({
    ownerUuid: z.uuid(),
    eggUuid: z.uuid(),
    backupConfigurationUuid: z.uuid().nullable(),
    suspended: z.boolean().optional(),
    trash: serverTrashSettingsSchema.nullable().optional(),
  }),
);

export const adminServerUpdateFormSchema = z.lazy(() =>
  adminServerUpdateSchema.unwrap().extend({
    nestUuid: z.string(),
  }),
);

export const adminServerTrashSchema = z.object({
  trash: serverTrashSettingsSchema.nullable(),
});

export const adminServerBackupSchema = z.looseObject({
  uuid: z.string(),
  server: z.lazy(() => adminServerSummarySchema).nullable(),
  systemBackupPolicyUuid: z.string().nullable(),
  databaseInstanceUuid: z.string().nullable(),
  databaseType: z.lazy(() => databaseAgentType).nullable(),
  kind: serverBackupKind,
  name: z.string(),
  ignoredFiles: z.array(z.string()),
  isSuccessful: z.boolean(),
  isLocked: z.boolean(),
  isBrowsable: z.boolean(),
  isStreaming: z.boolean(),
  isAbortable: z.boolean(),
  isShared: z.boolean(),
  checksum: z.string().nullable(),
  bytes: z.number(),
  files: z.number(),
  metadata: z.record(z.string(), z.unknown()),
  deletionStatus: z.enum(['deleting', 'failed']).nullable(),
  retentionStatus: serverBackupRetentionStatusSchema.nullable(),
  completed: z.coerce.date().nullable(),
  created: z.coerce.date(),
});

const adminServerDatabaseBaseShape = {
  uuid: z.string(),
  name: z.string(),
  isLocked: z.boolean(),
  username: z.string(),
  host: z.string(),
  port: z.number(),
  type: databaseType,
  created: z.coerce.date(),
};

export const adminServerDatabaseBaseSchema = z.looseObject(adminServerDatabaseBaseShape);

export const adminServerDatabaseSchema = z.looseObject({
  ...adminServerDatabaseBaseShape,
  server: z.lazy(() => adminServerSummarySchema),
});

export const adminServerServerDatabaseSchema = z.looseObject({
  ...adminServerDatabaseBaseShape,
  databaseHost: z.lazy(() => adminDatabaseHostSchema),
});

const adminServerDatabaseAgentBaseShape = {
  uuid: z.string(),
  databaseAgentTemplate: z.lazy(() => adminDatabaseAgentTemplateSchema).nullable(),
  templateVersion: z.number().nullable(),
  updateAvailable: z.boolean(),
  type: z.lazy(() => databaseAgentType),
  host: z.string().nullable(),
  port: z.number().nullable(),
  name: z.string(),
  isLocked: z.boolean(),
  image: z.preprocess(nullableString, z.string().nullable()),
  imageOverride: z.preprocess(nullableString, z.string().nullable()),
  env: z.record(z.string(), z.string()),
  envOverrides: z.record(z.string(), z.string()).nullable(),
  memory: z.number(),
  swap: z.number(),
  disk: z.number(),
  ioWeight: z.number().nullable(),
  cpu: z.number(),
  memoryOverride: z.number().nullable(),
  swapOverride: z.number().nullable(),
  diskOverride: z.number().nullable(),
  ioWeightOverride: z.number().nullable(),
  cpuOverride: z.number().nullable(),
  created: z.coerce.date(),
};

export const adminServerDatabaseAgentSchema = z.looseObject({
  ...adminServerDatabaseAgentBaseShape,
  server: z.lazy(() => adminServerSummarySchema),
});

export const adminServerServerDatabaseAgentSchema = z.looseObject({
  ...adminServerDatabaseAgentBaseShape,
  databaseAgentHost: z.lazy(() => adminDatabaseAgentHostSchema),
});

export const adminDatabaseAgentBaseSchema = z.looseObject(adminServerDatabaseAgentBaseShape);

export const adminServerMountSchema = z.looseObject({
  mount: z.lazy(() => adminMountSchema),
  created: z.coerce.date().nullable(),
});

export const adminServerDeviceSchema = z.looseObject({
  device: z.lazy(() => adminDeviceSchema),
  created: z.coerce.date().nullable(),
});

export type AdminServer = z.infer<typeof adminServerSchema>;
export type AdminServerLimits = z.infer<typeof adminServerLimitsSchema>;
export type AdminServerFeatureLimits = z.infer<typeof adminServerFeatureLimitsSchema>;
export type AdminServerCreate = z.infer<typeof adminServerCreateSchema>;
export type AdminServerCreateForm = z.infer<typeof adminServerCreateFormSchema>;
export type AdminServerDeploy = z.infer<typeof adminServerDeploySchema>;
export type AdminServerUpdate = z.infer<typeof adminServerUpdateSchema>;
export type AdminServerUpdateForm = z.infer<typeof adminServerUpdateFormSchema>;
export type AdminServerBackup = z.infer<typeof adminServerBackupSchema>;
export type AdminServerDatabase = z.infer<typeof adminServerDatabaseSchema>;
export type AdminServerServerDatabase = z.infer<typeof adminServerServerDatabaseSchema>;
export type AdminServerDatabaseAgent = z.infer<typeof adminServerDatabaseAgentSchema>;
export type AdminServerServerDatabaseAgent = z.infer<typeof adminServerServerDatabaseAgentSchema>;
export type AdminServerMount = z.infer<typeof adminServerMountSchema>;
export type AdminServerDevice = z.infer<typeof adminServerDeviceSchema>;
