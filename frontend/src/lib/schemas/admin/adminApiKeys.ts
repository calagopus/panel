import { z } from 'zod';
import { userSchema } from '@/lib/schemas/user.ts';

export const adminApiKeySchema = z.looseObject({
  uuid: z.uuid(),
  creator: userSchema.nullable(),
  name: z.string().min(3).max(31),
  keyStart: z.string(),
  allowedIps: z.array(z.ipv4().or(z.ipv6()).or(z.cidrv4()).or(z.cidrv6())),
  enabled: z.boolean(),
  adminPermissions: z.array(z.string()).min(1),
  serverPermissions: z.array(z.string()),
  unrestrictedAdmin: z.boolean(),
  expires: z.coerce.date().nullable().optional(),
  lastUsed: z.coerce.date().nullable(),
  created: z.coerce.date(),
});

export const adminApiKeyUpdateSchema = z.lazy(() =>
  adminApiKeySchema.omit({
    uuid: true,
    creator: true,
    keyStart: true,
    lastUsed: true,
    created: true,
  }),
);
