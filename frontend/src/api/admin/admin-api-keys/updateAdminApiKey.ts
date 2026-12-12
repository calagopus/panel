import { z } from 'zod';
import { axiosInstance } from '@/api/axios.ts';
import { adminApiKeyUpdateSchema } from '@/lib/schemas/admin/adminApiKeys.ts';
import { serializeForApi } from '@/lib/serialization/api-transform.ts';

export default async (
  adminApiKeyUuid: string,
  data: Partial<z.infer<typeof adminApiKeyUpdateSchema>>,
): Promise<void> => {
  await axiosInstance.patch(
    `/api/admin/admin-api-keys/${adminApiKeyUuid}`,
    serializeForApi(adminApiKeyUpdateSchema, data as z.infer<typeof adminApiKeyUpdateSchema>),
  );
};
