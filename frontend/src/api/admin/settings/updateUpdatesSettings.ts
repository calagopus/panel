import { z } from 'zod';
import { axiosInstance } from '@/api/axios.ts';
import { adminSettingsUpdatesUpdateSchema } from '@/lib/schemas/admin/settings.ts';
import { serializeForApi } from '@/lib/serialization/api-transform.ts';

export default async (data: z.infer<typeof adminSettingsUpdatesUpdateSchema>): Promise<void> => {
  await axiosInstance.put('/api/admin/settings', {
    updates: serializeForApi(adminSettingsUpdatesUpdateSchema, data),
  });
};
