import { z } from 'zod';
import { axiosInstance } from '@/api/axios.ts';
import { oAuthProviderSchema } from '@/lib/schemas/generic.ts';
import { reauthenticationLevel, twoFactorMethod } from '@/lib/schemas/user.ts';
import { parseFromApi } from '@/lib/serialization/api-transform.ts';

const reauthenticationStatusSchema = z.object({
  level: reauthenticationLevel.nullable(),
  expires: z.coerce.date().nullable(),
  methods: z.object({
    password: z.boolean(),
    twoFactor: z.array(twoFactorMethod.exclude(['security_key'])),
    securityKey: z.boolean(),
    oauthProviders: z.array(oAuthProviderSchema),
  }),
});

export type ReauthenticationStatus = z.infer<typeof reauthenticationStatusSchema>;

export default async (): Promise<ReauthenticationStatus> => {
  const { data } = await axiosInstance.get('/api/client/account/reauthentication');
  return parseFromApi(reauthenticationStatusSchema, data);
};
