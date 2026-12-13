import { axiosInstance } from '@/api/axios.ts';
import { prepareCredentialRequestOptions } from '@/lib/auth/webauthn.ts';

interface Response {
  uuid: string;
  options: CredentialRequestOptions;
}

export default async (): Promise<Response> => {
  const { data } = await axiosInstance.get('/api/auth/login/security-key/discoverable');
  return {
    uuid: data.uuid,
    options: prepareCredentialRequestOptions(data.options),
  };
};
