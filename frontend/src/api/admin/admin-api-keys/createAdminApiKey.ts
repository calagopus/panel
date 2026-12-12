import { z } from 'zod';
import { axiosInstance } from '@/api/axios.ts';
import { adminApiKeySchema, adminApiKeyUpdateSchema } from '@/lib/schemas/admin/adminApiKeys.ts';
import { parseFromApi, serializeForApi } from '@/lib/serialization/api-transform.ts';

const createAdminApiKeyResponseSchema = z.object({
  adminApiKey: adminApiKeySchema,
  key: z.string(),
});

export default async (
  keyData: z.infer<typeof adminApiKeyUpdateSchema>,
): Promise<z.infer<typeof createAdminApiKeyResponseSchema>> => {
  const { data } = await axiosInstance.post(
    '/api/admin/admin-api-keys',
    serializeForApi(adminApiKeyUpdateSchema, keyData),
  );
  return parseFromApi(createAdminApiKeyResponseSchema, data);
};
