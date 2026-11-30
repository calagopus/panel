import { z } from 'zod';
import { nullableString } from '@/lib/serialization/transformers.ts';

export const adminNestSchema = z.looseObject({
  uuid: z.string(),
  author: z.string().min(2).max(255),
  name: z.string().min(1).max(255),
  description: z.preprocess(nullableString, z.string().max(1024).nullable()),
  created: z.coerce.date(),
});

export const adminNestRefSchema = adminNestSchema.pick({ uuid: true, name: true });

export const adminNestCountsSchema = z.record(
  z.string(),
  z.object({
    nestEggs: z.number(),
    nestServers: z.number(),
  }),
);

export const adminNestUpdateSchema = z.lazy(() =>
  adminNestSchema.omit({
    uuid: true,
    created: true,
  }),
);
