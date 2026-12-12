import { z } from 'zod';
import { axiosInstance } from '@/api/axios.ts';
import { adminActivitySchema } from '@/lib/schemas/admin/activity.ts';
import { parsePaginationFromApi } from '@/lib/serialization/api-transform.ts';

export default async (
  userUuid: string | null,
  adminApiKeyUuid: string | null,
  page: number,
  search?: string,
  perPage?: number,
): Promise<Pagination<z.infer<typeof adminActivitySchema>>> => {
  const { data } = await axiosInstance.get('/api/admin/activity', {
    params: { user: userUuid, admin_api_key: adminApiKeyUuid, page, per_page: perPage, search },
  });
  return parsePaginationFromApi(adminActivitySchema, data.activities);
};
