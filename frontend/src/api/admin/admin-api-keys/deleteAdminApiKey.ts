import { axiosInstance } from '@/api/axios.ts';

export default async (adminApiKeyUuid: string): Promise<void> => {
  await axiosInstance.delete(`/api/admin/admin-api-keys/${adminApiKeyUuid}`);
};
