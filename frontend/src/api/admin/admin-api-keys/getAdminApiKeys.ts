import { z } from 'zod';
import { axiosInstance } from '@/api/axios.ts';
import { adminApiKeySchema } from '@/lib/schemas/admin/adminApiKeys.ts';
import { parsePaginationFromApi } from '@/lib/serialization/api-transform.ts';

export default async (
  page: number,
  search?: string,
  perPage?: number,
): Promise<Pagination<z.infer<typeof adminApiKeySchema>>> => {
  const { data } = await axiosInstance.get('/api/admin/admin-api-keys', {
    params: { page, per_page: perPage, search },
  });
  return parsePaginationFromApi(adminApiKeySchema, data.admin_api_keys);
};
