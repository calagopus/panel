import { z } from 'zod';
import { activityApiKeySchema, activitySchema } from '@/lib/schemas/activity.ts';

export const adminActivitySchema = z.lazy(() =>
  activitySchema.extend({
    adminApiKey: activityApiKeySchema.nullable(),
  }),
);
