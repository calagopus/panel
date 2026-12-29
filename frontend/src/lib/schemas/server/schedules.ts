import cronstrue from 'cronstrue';
import { ZodType, z } from 'zod';
import { archiveFormatLabelMapping, patchFormatLabelMapping, scheduleHttpMethodLabelMapping } from '@/lib/enums.ts';
import { ruleMessage } from '@/lib/schemas/rules.ts';

export function isValidCronExpression(schedule: string): boolean {
  const fields = schedule.trim().split(/\s+/).length;
  if (fields < 5 || fields > 7) return false;

  try {
    cronstrue.toString(schedule);
    return true;
  } catch {
    return false;
  }
}

export const serverScheduleStepVariableSchema = z.object({
  variable: z.string().min(1).max(255),
});

export const serverScheduleStepDynamicSchema = z.union([
  z.string().min(1).max(16384),
  serverScheduleStepVariableSchema,
]);

export const serverScheduleComparator = z.enum([
  'smaller_than',
  'smaller_than_or_equals',
  'equal',
  'greater_than',
  'greater_than_or_equals',
]);

export const serverScheduleTriggerCronSchema = z.object({
  type: z.literal('cron'),
  schedule: z.string().refine(isValidCronExpression, { message: 'Invalid cron expression' }),
  weekInterval: z.number().int().min(1).max(52).default(1),
  weekAnchor: z.iso.date().nullable().default(null),
});

export const serverScheduleTriggerPowerActionSchema = z.object({
  type: z.literal('power_action'),
  action: z.enum(['start', 'stop', 'restart', 'kill']),
});

export const serverScheduleTriggerServerStateSchema = z.object({
  type: z.literal('server_state'),
  state: z.enum(['offline', 'starting', 'stopping', 'running']),
});

export const serverScheduleTriggerBackupStatusSchema = z.object({
  type: z.literal('backup_status'),
  status: z.enum(['starting', 'finished', 'failed']),
});

export const serverScheduleTriggerDatabaseBackupStatusSchema = z.object({
  type: z.literal('database_backup_status'),
  status: z.enum(['starting', 'finished', 'failed']),
});

export const serverScheduleTriggerConsoleLineSchema = z.object({
  type: z.literal('console_line'),
  contains: z.string().min(1).max(1024),
  caseInsensitive: z.boolean(),
  outputInto: serverScheduleStepVariableSchema.nullable(),
});

export const serverScheduleTriggerCrashSchema = z.object({
  type: z.literal('crash'),
});

export const serverScheduleResourceMetric = z.enum(['cpu', 'memory', 'disk']);

export const serverScheduleTriggerScheduleCompletionSchema = z.object({
  type: z.literal('schedule_completion'),
  schedule: z.string().min(1),
  successful: z.boolean(),
});

const percentageRule = ruleMessage((t) => t('common.form.rule.percentage', {}));

export const serverScheduleTriggerResourceUsageSchema = z
  .object({
    type: z.literal('resource_usage'),
    metric: serverScheduleResourceMetric,
    comparator: serverScheduleComparator,
    value: z.number().min(0),
    percentage: z.boolean(),
    forSeconds: z
      .number()
      .min(0)
      .max(24 * 60 * 60),
  })
  .refine((data) => !data.percentage || data.value <= 100, {
    ...percentageRule,
    path: ['value'],
  });

export const serverScheduleTriggerSchema = z.discriminatedUnion('type', [
  serverScheduleTriggerCronSchema,
  serverScheduleTriggerPowerActionSchema,
  serverScheduleTriggerServerStateSchema,
  serverScheduleTriggerBackupStatusSchema,
  serverScheduleTriggerDatabaseBackupStatusSchema,
  serverScheduleTriggerScheduleCompletionSchema,
  serverScheduleTriggerResourceUsageSchema,
  serverScheduleTriggerConsoleLineSchema,
  serverScheduleTriggerCrashSchema,
]);

export const serverScheduleConditionNoneSchema = z.object({
  type: z.literal('none'),
});

export const serverScheduleConditionServerStateSchema = z.object({
  type: z.literal('server_state'),
  state: z.enum(['offline', 'starting', 'stopping', 'running']),
});

export const serverScheduleConditionUptimeSchema = z.object({
  type: z.literal('uptime'),
  value: z.number(),
  comparator: serverScheduleComparator,
});

export const serverScheduleConditionResourceUsageSchema = z
  .object({
    type: z.literal('resource_usage'),
    metric: serverScheduleResourceMetric,
    comparator: serverScheduleComparator,
    value: z.number().min(0),
    percentage: z.boolean(),
  })
  .refine((data) => !data.percentage || data.value <= 100, {
    ...percentageRule,
    path: ['value'],
  });

export const serverScheduleConditionFileExistsSchema = z.object({
  type: z.literal('file_exists'),
  file: z.string().min(1).max(255),
});

export const serverScheduleConditionVariableExists = z.object({
  type: z.literal('variable_exists'),
  variable: serverScheduleStepVariableSchema,
});

export const serverScheduleConditionVariableEquals = z.object({
  type: z.literal('variable_equals'),
  variable: serverScheduleStepVariableSchema,
  equals: serverScheduleStepDynamicSchema,
});

export const serverScheduleConditionVariableContains = z.object({
  type: z.literal('variable_contains'),
  variable: serverScheduleStepVariableSchema,
  contains: serverScheduleStepDynamicSchema,
});

export const serverScheduleConditionVariableStartsWith = z.object({
  type: z.literal('variable_starts_with'),
  variable: serverScheduleStepVariableSchema,
  startsWith: serverScheduleStepDynamicSchema,
});

export const serverScheduleConditionVariableEndsWith = z.object({
  type: z.literal('variable_ends_with'),
  variable: serverScheduleStepVariableSchema,
  endsWith: serverScheduleStepDynamicSchema,
});

export type ServerScheduleCondition =
  | z.infer<typeof serverScheduleConditionNoneSchema>
  | {
      type: 'and' | 'or';
      conditions: ServerScheduleCondition[];
    }
  | {
      type: 'not';
      condition: ServerScheduleCondition;
    }
  | z.infer<typeof serverScheduleConditionServerStateSchema>
  | z.infer<typeof serverScheduleConditionUptimeSchema>
  | z.infer<typeof serverScheduleConditionResourceUsageSchema>
  | z.infer<typeof serverScheduleConditionFileExistsSchema>
  | z.infer<typeof serverScheduleConditionVariableExists>
  | z.infer<typeof serverScheduleConditionVariableEquals>
  | z.infer<typeof serverScheduleConditionVariableContains>
  | z.infer<typeof serverScheduleConditionVariableStartsWith>
  | z.infer<typeof serverScheduleConditionVariableEndsWith>;

export const serverScheduleConditionSchema: ZodType<ServerScheduleCondition> = z.lazy(() =>
  z.discriminatedUnion('type', [
    serverScheduleConditionNoneSchema,

    z.object({
      type: z.literal('and'),
      conditions: z.array(serverScheduleConditionSchema),
    }),
    z.object({
      type: z.literal('or'),
      conditions: z.array(serverScheduleConditionSchema),
    }),
    z.object({
      type: z.literal('not'),
      condition: serverScheduleConditionSchema,
    }),

    serverScheduleConditionServerStateSchema,
    serverScheduleConditionUptimeSchema,
    serverScheduleConditionResourceUsageSchema,
    serverScheduleConditionFileExistsSchema,

    serverScheduleConditionVariableExists,
    serverScheduleConditionVariableEquals,
    serverScheduleConditionVariableContains,
    serverScheduleConditionVariableStartsWith,
    serverScheduleConditionVariableEndsWith,
  ]),
);

export const serverScheduleSchema = z.looseObject({
  uuid: z.string(),
  name: z.string().min(1).max(255),
  enabled: z.boolean(),
  triggers: z.array(serverScheduleTriggerSchema),
  condition: serverScheduleConditionSchema,
  lastRun: z.coerce.date().nullable(),
  lastFailure: z.coerce.date().nullable(),
  created: z.coerce.date(),
});

export const serverScheduleUpdateSchema = z.lazy(() =>
  serverScheduleSchema.omit({
    uuid: true,
    lastRun: true,
    lastFailure: true,
    created: true,
  }),
);

export const serverScheduleStepSleepSchema = z.object({
  type: z.literal('sleep'),
  duration: z
    .number()
    .min(1)
    .max(24 * 60 * 60 * 1000),
});

export const serverScheduleStepEnsureSchema = z.object({
  type: z.literal('ensure'),
  condition: serverScheduleConditionSchema,
});

export const serverScheduleStepIfSchema = z.object({
  type: z.literal('if'),
  condition: serverScheduleConditionSchema,
});

export const serverScheduleStepElseIfSchema = z.object({
  type: z.literal('else_if'),
  condition: serverScheduleConditionSchema,
});

export const serverScheduleStepElseSchema = z.object({
  type: z.literal('else'),
});

export const serverScheduleStepEndIfSchema = z.object({
  type: z.literal('end_if'),
});

export const serverScheduleStepExitSchema = z.object({
  type: z.literal('exit'),
  successful: z.boolean(),
});

export const serverScheduleStepWaitForStateSchema = z.object({
  type: z.literal('wait_for_state'),
  ignoreFailure: z.boolean(),
  state: z.enum(['offline', 'starting', 'stopping', 'running']),
  timeout: z
    .number()
    .min(1)
    .max(24 * 60 * 60 * 1000),
});

export const serverScheduleStepFormatSchema = z.object({
  type: z.literal('format'),
  format: z.string().min(1).max(16384),
  outputInto: serverScheduleStepVariableSchema,
});

export const serverScheduleStepMatchRegexSchema = z.object({
  type: z.literal('match_regex'),
  input: serverScheduleStepDynamicSchema,
  regex: z.string().min(1),
  outputInto: z.array(serverScheduleStepVariableSchema.nullable()),
});

export const serverScheduleStepWaitForConsoleLineSchema = z.object({
  type: z.literal('wait_for_console_line'),
  ignoreFailure: z.boolean(),
  contains: serverScheduleStepDynamicSchema,
  caseInsensitive: z.boolean(),
  timeout: z
    .number()
    .min(1)
    .max(24 * 60 * 60 * 1000),
  outputInto: serverScheduleStepVariableSchema.nullable(),
});

export const serverScheduleStepSendPowerSchema = z.object({
  type: z.literal('send_power'),
  ignoreFailure: z.boolean(),
  action: z.enum(['start', 'stop', 'restart', 'kill']),
});

export const serverScheduleStepSendCommandSchema = z.object({
  type: z.literal('send_command'),
  ignoreFailure: z.boolean(),
  command: serverScheduleStepDynamicSchema,
});

export const serverScheduleStepCreateBackupSchema = z.object({
  type: z.literal('create_backup'),
  ignoreFailure: z.boolean(),
  foreground: z.boolean(),
  name: serverScheduleStepDynamicSchema.nullable(),
  backupGroupUuid: z.uuid().nullable().optional(),
  ignoredFiles: z.array(z.string()),
  outputInto: serverScheduleStepVariableSchema.nullable(),
});

export const serverScheduleStepCreateDatabaseBackupSchema = z.object({
  type: z.literal('create_database_backup'),
  ignoreFailure: z.boolean(),
  foreground: z.boolean(),
  name: serverScheduleStepDynamicSchema.nullable(),
  databaseInstanceUuid: z.uuid(),
  backupGroupUuid: z.uuid().nullable().optional(),
  outputInto: serverScheduleStepVariableSchema.nullable(),
});

export const serverScheduleStepBackupSelectorSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('latest'),
    backupGroupUuid: z.uuid().nullable().optional(),
  }),
  z.object({
    mode: z.literal('oldest'),
    backupGroupUuid: z.uuid().nullable().optional(),
  }),
  z.object({
    mode: z.literal('uuid'),
    uuid: serverScheduleStepDynamicSchema,
  }),
  z.object({
    mode: z.literal('name'),
    name: serverScheduleStepDynamicSchema,
    backupGroupUuid: z.uuid().nullable().optional(),
    oldest: z.boolean().optional(),
  }),
]);

export const serverScheduleStepRestoreBackupSchema = z.object({
  type: z.literal('restore_backup'),
  ignoreFailure: z.boolean(),
  truncateDirectory: z.boolean(),
  restoreStartup: z.boolean(),
  backup: serverScheduleStepBackupSelectorSchema,
});

export const serverScheduleStepDeleteBackupSchema = z.object({
  type: z.literal('delete_backup'),
  ignoreFailure: z.boolean(),
  backup: serverScheduleStepBackupSelectorSchema,
});

export const serverScheduleStepMoveBackupSchema = z.object({
  type: z.literal('move_backup'),
  ignoreFailure: z.boolean(),
  backup: serverScheduleStepBackupSelectorSchema,
  backupGroupUuid: z.uuid().nullable().optional(),
});

export const serverScheduleStepDeleteDatabaseBackupSchema = z.object({
  type: z.literal('delete_database_backup'),
  ignoreFailure: z.boolean(),
  backup: serverScheduleStepBackupSelectorSchema,
  databaseInstanceUuid: z.uuid().nullable().optional(),
});

export const serverScheduleStepMoveDatabaseBackupSchema = z.object({
  type: z.literal('move_database_backup'),
  ignoreFailure: z.boolean(),
  backup: serverScheduleStepBackupSelectorSchema,
  databaseInstanceUuid: z.uuid().nullable().optional(),
  backupGroupUuid: z.uuid().nullable().optional(),
});

export const serverScheduleStepRestoreDatabaseBackupSchema = z.object({
  type: z.literal('restore_database_backup'),
  ignoreFailure: z.boolean(),
  backup: serverScheduleStepBackupSelectorSchema,
  sourceDatabaseInstanceUuid: z.uuid().nullable().optional(),
  databaseInstanceUuid: z.uuid().nullable().optional(),
});

export const serverScheduleStepCreateDirectorySchema = z.object({
  type: z.literal('create_directory'),
  ignoreFailure: z.boolean(),
  root: serverScheduleStepDynamicSchema,
  name: serverScheduleStepDynamicSchema,
});

export const serverScheduleStepWriteFileSchema = z.object({
  type: z.literal('write_file'),
  ignoreFailure: z.boolean(),
  append: z.boolean(),
  file: serverScheduleStepDynamicSchema,
  content: serverScheduleStepDynamicSchema,
});

export const serverScheduleStepCopyFileSchema = z.object({
  type: z.literal('copy_file'),
  ignoreFailure: z.boolean(),
  foreground: z.boolean(),
  file: serverScheduleStepDynamicSchema,
  destination: serverScheduleStepDynamicSchema,
});

export const serverScheduleStepDeleteFilesSchema = z.object({
  type: z.literal('delete_files'),
  ignoreFailure: z.boolean(),
  trash: z.boolean(),
  wildcards: z.boolean(),
  root: serverScheduleStepDynamicSchema,
  files: z.array(z.string().min(1)).min(1),
});

export const serverScheduleStepRenameFilesSchema = z.object({
  type: z.literal('rename_files'),
  ignoreFailure: z.boolean(),
  root: serverScheduleStepDynamicSchema,
  files: z
    .array(
      z.object({
        from: z.string().min(1),
        to: z.string().min(1),
      }),
    )
    .min(1),
});

export const serverScheduleStepCompressFilesSchema = z.object({
  type: z.literal('compress_files'),
  ignoreFailure: z.boolean(),
  foreground: z.boolean(),
  wildcards: z.boolean(),
  root: serverScheduleStepDynamicSchema,
  files: z.array(z.string().min(1)).min(1),
  format: z.enum(Object.keys(archiveFormatLabelMapping)),
  name: serverScheduleStepDynamicSchema,
});

export const serverScheduleStepDecompressFileSchema = z.object({
  type: z.literal('decompress_file'),
  ignoreFailure: z.boolean(),
  foreground: z.boolean(),
  root: serverScheduleStepDynamicSchema,
  file: serverScheduleStepDynamicSchema,
});

export const serverScheduleStepPatchFilesSchema = z.object({
  type: z.literal('patch_files'),
  ignoreFailure: z.boolean(),
  root: serverScheduleStepDynamicSchema,
  format: z.enum(Object.keys(patchFormatLabelMapping)),
  patch: serverScheduleStepDynamicSchema,
  file: serverScheduleStepDynamicSchema.nullable(),
  strip: z.number().int().min(0),
});

export const serverScheduleStepPullFileSchema = z.object({
  type: z.literal('pull_file'),
  ignoreFailure: z.boolean(),
  foreground: z.boolean(),
  root: serverScheduleStepDynamicSchema,
  url: serverScheduleStepDynamicSchema,
  fileName: serverScheduleStepDynamicSchema.nullable(),
  useHeader: z.boolean(),
});

export const serverScheduleStepUpdateStartupVariableSchema = z.object({
  type: z.literal('update_startup_variable'),
  ignoreFailure: z.boolean(),
  envVariable: serverScheduleStepDynamicSchema,
  value: serverScheduleStepDynamicSchema,
});

export const serverScheduleStepUpdateStartupCommandSchema = z.object({
  type: z.literal('update_startup_command'),
  ignoreFailure: z.boolean(),
  command: serverScheduleStepDynamicSchema,
});

export const serverScheduleStepUpdateStartupDockerImageSchema = z.object({
  type: z.literal('update_startup_docker_image'),
  ignoreFailure: z.boolean(),
  image: serverScheduleStepDynamicSchema,
});

export const serverScheduleStepHttpHeaderSchema = z.object({
  name: z.string().min(1).max(128),
  value: serverScheduleStepDynamicSchema,
});

export const serverScheduleStepHttpRequestSchema = z.object({
  type: z.literal('http_request'),
  ignoreFailure: z.boolean(),
  method: z.enum(Object.keys(scheduleHttpMethodLabelMapping)),
  url: z.url().max(16384),
  headers: z.array(serverScheduleStepHttpHeaderSchema).max(32),
  body: serverScheduleStepDynamicSchema.nullable(),
  timeout: z
    .number()
    .min(1)
    .max(60 * 1000),
  ignoreErrorStatus: z.boolean(),
  outputStatusInto: serverScheduleStepVariableSchema.nullable(),
  outputBodyInto: serverScheduleStepVariableSchema.nullable(),
});

export const serverScheduleStepActionSchema = z.discriminatedUnion('type', [
  serverScheduleStepSleepSchema,
  serverScheduleStepEnsureSchema,
  serverScheduleStepIfSchema,
  serverScheduleStepElseIfSchema,
  serverScheduleStepElseSchema,
  serverScheduleStepEndIfSchema,
  serverScheduleStepExitSchema,
  serverScheduleStepWaitForStateSchema,
  serverScheduleStepFormatSchema,
  serverScheduleStepMatchRegexSchema,
  serverScheduleStepWaitForConsoleLineSchema,
  serverScheduleStepSendPowerSchema,
  serverScheduleStepSendCommandSchema,
  serverScheduleStepCreateBackupSchema,
  serverScheduleStepCreateDatabaseBackupSchema,
  serverScheduleStepRestoreBackupSchema,
  serverScheduleStepDeleteBackupSchema,
  serverScheduleStepMoveBackupSchema,
  serverScheduleStepDeleteDatabaseBackupSchema,
  serverScheduleStepMoveDatabaseBackupSchema,
  serverScheduleStepRestoreDatabaseBackupSchema,
  serverScheduleStepCreateDirectorySchema,
  serverScheduleStepWriteFileSchema,
  serverScheduleStepCopyFileSchema,
  serverScheduleStepDeleteFilesSchema,
  serverScheduleStepRenameFilesSchema,
  serverScheduleStepCompressFilesSchema,
  serverScheduleStepDecompressFileSchema,
  serverScheduleStepPatchFilesSchema,
  serverScheduleStepPullFileSchema,
  serverScheduleStepUpdateStartupVariableSchema,
  serverScheduleStepUpdateStartupCommandSchema,
  serverScheduleStepUpdateStartupDockerImageSchema,
  serverScheduleStepHttpRequestSchema,
]);

export const serverScheduleStepSchema = z.looseObject({
  uuid: z.string(),
  order: z.number(),
  action: serverScheduleStepActionSchema,
  error: z.string().nullable(),
  created: z.coerce.date(),
});

export const serverScheduleStepUpdateSchema = z.lazy(() =>
  serverScheduleStepSchema.omit({
    uuid: true,
    error: true,
    created: true,
  }),
);

export const serverScheduleStatusSchema = z.object({
  running: z.boolean(),
  step: z.string().nullable(),
  errors: z.record(z.string(), z.string()),
});

export type ServerSchedule = z.infer<typeof serverScheduleSchema>;
export type ServerScheduleStep = z.infer<typeof serverScheduleStepSchema>;
