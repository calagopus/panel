import { z } from 'zod';
import { axiosInstance } from '@/api/axios.ts';
import { serializeForApi } from '@/lib/serialization/api-transform.ts';

const requestSchema = z.object({
  email: z.email().max(255),
  language: z.string().optional(),
  captcha: z.string().nullable().optional(),
});

export default async (data: z.infer<typeof requestSchema>): Promise<void> => {
  await axiosInstance.post('/api/auth/register/email', serializeForApi(requestSchema, data));
};
