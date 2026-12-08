import { z } from 'zod';

export const userSshKeyProvider = z.enum(['github', 'gitlab', 'launchpad']);

export const userSshKeySchema = z.looseObject({
  uuid: z.string(),
  name: z.string(),
  fingerprint: z.string(),
  created: z.coerce.date(),
});

export const userSshKeyNameSchema = z.string().min(3).max(31);

export const userSshKeyCreateSchema = z.object({
  name: userSshKeyNameSchema,
  publicKey: z.string().trim().min(1),
});

export const userSshKeyImportSchema = z.object({
  provider: userSshKeyProvider,
  username: z
    .string()
    .min(3)
    .max(31)
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9_.+-]*$/),
});
