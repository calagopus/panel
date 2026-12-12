import { z } from 'zod';
import { axiosInstance } from '@/api/axios.ts';
import { dashboardDeleteAccountSchema } from '@/lib/schemas/dashboard.ts';

export default async (data: z.infer<typeof dashboardDeleteAccountSchema>): Promise<void> => {
  await axiosInstance.delete('/api/client/account', { data });
};
