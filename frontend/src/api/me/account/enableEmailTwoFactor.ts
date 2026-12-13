import { z } from 'zod';
import { axiosInstance } from '@/api/axios.ts';
import { parseFromApi } from '@/lib/serialization/api-transform.ts';

const enableEmailTwoFactorResponseSchema = z.object({
  recoveryCodes: z.array(z.string()),
});

export default async (): Promise<z.infer<typeof enableEmailTwoFactorResponseSchema>> => {
  const { data } = await axiosInstance.post('/api/client/account/two-factor/email');
  return parseFromApi(enableEmailTwoFactorResponseSchema, data);
};
