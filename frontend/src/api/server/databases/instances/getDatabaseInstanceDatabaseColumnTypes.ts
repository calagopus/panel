import { axiosInstance } from '@/api/axios.ts';

export default async (
  uuid: string,
  instanceUuid: string,
  databaseUuid: string,
  userUuid: string,
): Promise<string[]> => {
  const { data } = await axiosInstance.get(
    `/api/client/servers/${uuid}/databases/instances/${instanceUuid}/databases/${databaseUuid}/explorer/tables/types`,
    { params: { user_uuid: userUuid } },
  );
  return data.types;
};
