import { z } from 'zod';
import { nullableNumber, nullableString } from '@/lib/serialization/transformers.ts';
import { databaseType, hostnameInputSchema, hostnameSchema, secretInput, secretSet } from '../generic.ts';

export const adminDatabaseCredentialsConnectionStringSchema = z.object({
  type: z.literal('connection_string'),
  connectionString: secretSet,
});

export const adminDatabaseCredentialsDetailsSchema = z.object({
  type: z.literal('details'),
  username: z.string(),
  password: secretSet,
  host: hostnameSchema,
  port: z.number(),
});

export const adminDatabaseCredentialsSchema = z.discriminatedUnion('type', [
  adminDatabaseCredentialsConnectionStringSchema,
  adminDatabaseCredentialsDetailsSchema,
]);

export const adminDatabaseHostSchema = z.looseObject({
  uuid: z.string(),
  name: z.string().min(1).max(255),
  type: z.lazy(() => databaseType),
  deploymentEnabled: z.boolean(),
  maintenanceEnabled: z.boolean(),
  publicHost: z.preprocess(nullableString, hostnameSchema.nullable()),
  publicPort: z.preprocess(nullableNumber, z.number().min(1).max(65535).nullable()),
  credentials: adminDatabaseCredentialsSchema,
  created: z.coerce.date(),
});

export const adminDatabaseCredentialsConnectionStringCreateSchema = z.object({
  type: z.literal('connection_string'),
  connectionString: z.preprocess((v) => v ?? '', z.url().min(1).max(255)),
});

export const adminDatabaseCredentialsDetailsCreateSchema = z.object({
  type: z.literal('details'),
  username: z.string().min(3).max(255),
  password: z.preprocess((v) => v ?? '', z.string().min(1).max(255)),
  host: hostnameSchema,
  port: z.number().min(1).max(65535),
});

export const adminDatabaseCredentialsCreateSchema = z.discriminatedUnion('type', [
  adminDatabaseCredentialsConnectionStringCreateSchema,
  adminDatabaseCredentialsDetailsCreateSchema,
]);

export const adminDatabaseCredentialsConnectionStringUpdateSchema =
  adminDatabaseCredentialsConnectionStringCreateSchema.extend({
    connectionString: z.preprocess(nullableString, z.url().min(1).max(255).nullable()),
  });

export const adminDatabaseCredentialsDetailsUpdateSchema = adminDatabaseCredentialsDetailsCreateSchema.extend({
  password: secretInput(),
});

export const adminDatabaseCredentialsUpdateSchema = z.discriminatedUnion('type', [
  adminDatabaseCredentialsConnectionStringUpdateSchema,
  adminDatabaseCredentialsDetailsUpdateSchema,
]);

export const adminDatabaseHostCreateSchema = z.lazy(() =>
  adminDatabaseHostSchema
    .omit({
      uuid: true,
      created: true,
      credentials: true,
    })
    .extend({
      publicHost: z.preprocess(nullableString, hostnameInputSchema.nullable()),
      credentials: adminDatabaseCredentialsCreateSchema,
    }),
);

export const adminDatabaseHostUpdateSchema = z.lazy(() =>
  adminDatabaseHostSchema
    .omit({
      uuid: true,
      created: true,
      credentials: true,
    })
    .extend({
      credentials: adminDatabaseCredentialsUpdateSchema,
    })
    .partial(),
);

export const adminDatabaseHostDatabaseSizeSchema = z.object({
  uuid: z.string(),
  name: z.string(),
  server: z.object({
    uuid: z.string(),
    name: z.string(),
  }),
  size: z.number(),
});

export const adminDatabaseHostCountsSchema = z.record(
  z.string(),
  z.object({
    databaseHostServerDatabases: z.number(),
  }),
);
