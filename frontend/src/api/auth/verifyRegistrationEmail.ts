import { z } from 'zod';
import { axiosInstance } from '@/api/axios.ts';
import { parseFromApi } from '@/lib/serialization/api-transform.ts';

const requestSchema = z.object({
  email: z.email().max(255),
  code: z.string().length(6),
});

const responseSchema = z.object({
  registrationToken: z.string(),
});

export default async (data: z.infer<typeof requestSchema>): Promise<z.infer<typeof responseSchema>> => {
  const { data: response } = await axiosInstance.post('/api/auth/register/verify-email', requestSchema.parse(data));
  return parseFromApi(responseSchema, response);
};
