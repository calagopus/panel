import { z } from 'zod';
import { axiosInstance } from '@/api/axios.ts';
import { serverDatabaseInstanceExplorerUserSchema } from '@/lib/schemas/server/databaseInstances.ts';
import { parseFromApi } from '@/lib/serialization/api-transform.ts';

export default async (
  uuid: string,
  instanceUuid: string,
  databaseUuid: string,
): Promise<z.infer<typeof serverDatabaseInstanceExplorerUserSchema>[]> => {
  const { data } = await axiosInstance.get(
    `/api/client/servers/${uuid}/databases/instances/${instanceUuid}/databases/${databaseUuid}/explorer/users`,
  );
  return data.users.map((item: unknown) => parseFromApi(serverDatabaseInstanceExplorerUserSchema, item));
};
