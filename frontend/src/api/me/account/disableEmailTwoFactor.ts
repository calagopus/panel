import { axiosInstance } from '@/api/axios.ts';

export default async (): Promise<void> => {
  await axiosInstance.delete('/api/client/account/two-factor/email');
};
