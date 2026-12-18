import { z } from 'zod';
import { adminEggEggRepositoryEggRefSchema } from '@/lib/schemas/admin/eggRepositories.ts';
import { nullableString } from '@/lib/serialization/transformers.ts';

export const adminEggConfigScriptSchema = z.object({
  container: z.string().min(2).max(255),
  content: z.string(),
  entrypoint: z.string().min(2).max(255),
});

export const adminEggSchema = z.looseObject({
  uuid: z.string(),
  eggRepositoryEgg: adminEggEggRepositoryEggRefSchema.nullable(),
  eggRepositoryEggHash: z.string().nullable(),
  author: z.string().min(2).max(255),
  name: z.string().min(1).max(255),
  description: z.preprocess(nullableString, z.string().max(1024).nullable()),
  configFiles: z.array(
    z.object({
      file: z.string(),
      parser: z.enum(['file', 'yaml', 'properties', 'ini', 'json', 'xml', 'toml']),
      createNew: z.boolean(),
      replace: z.array(
        z.object({
          match: z.string(),
          insertNew: z.boolean(),
          updateExisting: z.boolean(),
          ifValue: z.preprocess(nullableString, z.string().nullable()),
          replaceWith: z.json(),
        }),
      ),
    }),
  ),
  configScript: z.lazy(() => adminEggConfigScriptSchema),
  configStartup: z.object({
    done: z.array(z.string()),
    stripAnsi: z.boolean(),
  }),
  configStop: z.object({
    type: z.string(),
    value: z.preprocess(nullableString, z.string().nullable()),
  }),
  configCrashDetection: z.object({
    enabled: z.boolean().nullable(),
    detectCleanExitAsCrash: z.boolean().nullable(),
    timeout: z.number().int().nonnegative().nullable(),
    cleanExitCodes: z.array(z.number().int().min(-2147483648).max(2147483647)).nullable(),
  }),
  startupCommands: z.record(z.string(), z.string()),
  forceOutgoingIp: z.boolean(),
  separatePort: z.boolean(),
  features: z.array(z.string()),
  dockerImages: z.record(z.string(), z.string()),
  fileDenylist: z.array(z.string()),
  created: z.coerce.date(),
});

export const adminEggRefSchema = adminEggSchema.pick({ uuid: true, name: true });

export const adminEggCreateSchema = z.lazy(() =>
  adminEggSchema
    .omit({
      uuid: true,
      eggRepositoryEgg: true,
      eggRepositoryEggHash: true,
      created: true,
    })
    .extend({
      eggRepositoryEggUuid: z.uuid().nullable(),
      startupCommands: z
        .record(z.string(), z.string().trim().min(1))
        .refine((commands) => Object.keys(commands).length > 0),
      dockerImages: z.record(z.string(), z.string().trim().min(1)),
    }),
);

export const adminEggUpdateSchema = z.lazy(() =>
  adminEggSchema
    .omit({
      uuid: true,
      eggRepositoryEgg: true,
      eggRepositoryEggHash: true,
      configScript: true,
      created: true,
    })
    .extend({
      name: z.string().min(3).max(255),
      eggRepositoryEggUuid: z.uuid().nullable(),
      startupCommands: z
        .record(z.string(), z.string().trim().min(1))
        .refine((commands) => Object.keys(commands).length > 0),
      dockerImages: z.record(z.string(), z.string().trim().min(1)),
    }),
);

export const adminEggVariableSchema = z.looseObject({
  uuid: z.string(),
  name: z.string().min(1).max(255),
  nameTranslations: z.record(z.string(), z.string().min(1).max(255)),
  description: z.preprocess(nullableString, z.string().max(1024).nullable()),
  descriptionTranslations: z.record(z.string(), z.string().min(1).max(1024)),
  order: z.number(),
  envVariable: z.string().min(1).max(255),
  defaultValue: z.preprocess(nullableString, z.string().max(1024).nullable()),
  userViewable: z.boolean(),
  userEditable: z.boolean(),
  isSecret: z.boolean(),
  rules: z.array(z.string()),
  created: z.coerce.date(),
});

export const adminEggVariableUpdateSchema = z.lazy(() =>
  adminEggVariableSchema
    .omit({
      uuid: true,
      isSecret: true,
      created: true,
    })
    .extend({
      name: z.string().min(3).max(255),
      secret: z.boolean(),
    }),
);

export const processConfigurationConfigParser = z.enum(['file', 'yaml', 'properties', 'ini', 'json', 'xml', 'toml']);

export const adminEggCountsSchema = z.record(
  z.string(),
  z.object({
    nestEggServers: z.number(),
  }),
);
