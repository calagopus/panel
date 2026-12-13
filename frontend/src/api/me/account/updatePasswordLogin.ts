import { axiosInstance } from '@/api/axios.ts';

export default async (data: { disabled: boolean }): Promise<void> => {
  await axiosInstance.put('/api/client/account/password-login', data);
};
