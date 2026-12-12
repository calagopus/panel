import { axiosInstance } from '@/api/axios.ts';

export default async (adminApiKeyUuid: string): Promise<string> => {
  const { data } = await axiosInstance.post(`/api/admin/admin-api-keys/${adminApiKeyUuid}/recreate`);
  return data.key;
};
