import { z } from 'zod';
import { axiosInstance } from '@/api/axios.ts';
import { authRegisterSchema } from '@/lib/schemas/auth.ts';
import { fullUserSchema } from '@/lib/schemas/user.ts';
import { parseFromApi, serializeForApi } from '@/lib/serialization/api-transform.ts';

const registerWithCaptchaSchema = authRegisterSchema.extend({
  language: z.string().optional(),
  captcha: z.string().nullable().optional(),
  registrationToken: z.string().optional(),
});

interface Response {
  user: z.infer<typeof fullUserSchema>;
}

export default async (registerData: z.infer<typeof registerWithCaptchaSchema>): Promise<Response> => {
  const { data } = await axiosInstance.post(
    '/api/auth/register',
    serializeForApi(registerWithCaptchaSchema, registerData),
  );
  return { ...data, user: parseFromApi(fullUserSchema, data.user) };
};
