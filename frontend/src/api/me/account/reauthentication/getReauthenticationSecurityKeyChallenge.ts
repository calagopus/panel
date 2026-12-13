import { axiosInstance } from '@/api/axios.ts';
import { prepareCredentialRequestOptions } from '@/lib/auth/webauthn.ts';

export default async (): Promise<CredentialRequestOptions> => {
  const { data } = await axiosInstance.get('/api/client/account/reauthentication/security-key');
  return prepareCredentialRequestOptions(data.options);
};
