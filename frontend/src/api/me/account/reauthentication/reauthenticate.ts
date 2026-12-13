import { z } from 'zod';
import { axiosInstance } from '@/api/axios.ts';
import { prepareCredentialForTransport } from '@/api/me/security-keys/postSecurityKeyChallenge.ts';
import { reauthenticationLevel } from '@/lib/schemas/user.ts';
import { parseFromApi } from '@/lib/serialization/api-transform.ts';

interface Data {
  password?: string;
  code?: string;
  method?: 'totp' | 'email';
  publicKeyCredential?: PublicKeyCredential;
}

export default async ({
  password,
  code,
  method,
  publicKeyCredential,
}: Data): Promise<z.infer<typeof reauthenticationLevel>> => {
  const { data } = await axiosInstance.post('/api/client/account/reauthentication', {
    password,
    code,
    method,
    public_key_credential: publicKeyCredential ? prepareCredentialForTransport(publicKeyCredential) : undefined,
  });
  return parseFromApi(reauthenticationLevel, data.level);
};
