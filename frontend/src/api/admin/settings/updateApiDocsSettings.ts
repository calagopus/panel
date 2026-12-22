import { z } from 'zod';
import { axiosInstance } from '@/api/axios.ts';
import { adminSettingsApiDocsSchema } from '@/lib/schemas/admin/settings.ts';
import { serializeForApi } from '@/lib/serialization/api-transform.ts';

export default async (data: z.infer<typeof adminSettingsApiDocsSchema>): Promise<void> => {
  await axiosInstance.put('/api/admin/settings', {
    api_docs: serializeForApi(adminSettingsApiDocsSchema, data),
  });
};
