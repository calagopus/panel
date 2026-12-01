import { z } from 'zod';
import { axiosInstance } from '@/api/axios.ts';
import { parseFromApi } from '@/lib/serialization/api-transform.ts';

const twoFactorSetupSchema = z.object({
  otpUrl: z.string(),
  secret: z.string(),
});

export type TwoFactorSetupResponse = z.infer<typeof twoFactorSetupSchema>;

export default async (): Promise<TwoFactorSetupResponse> => {
  const { data } = await axiosInstance.get('/api/client/account/two-factor');
  return parseFromApi(twoFactorSetupSchema, data);
};
