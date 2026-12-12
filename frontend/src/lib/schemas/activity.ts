import { z } from 'zod';
import { userSchema } from '@/lib/schemas/user.ts';

export const activityApiKeySchema = z.object({
  uuid: z.uuid(),
  name: z.string(),
});

export const activitySchema = z.looseObject({
  user: userSchema.nullable(),
  impersonator: userSchema.nullable(),
  apiKey: activityApiKeySchema.nullable(),
  event: z.string(),
  ip: z.string().nullable(),
  data: z.json().nullable(),
  created: z.coerce.date(),
});
