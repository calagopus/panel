import { z } from 'zod';
import { axiosInstance, msgpackConfig } from '@/api/axios.ts';
import { serverDatabaseRowsInsertSchema } from '@/lib/schemas/server/databases.ts';
import { serializeForApi } from '@/lib/serialization/api-transform.ts';

export default async (
  uuid: string,
  instanceUuid: string,
  databaseUuid: string,
  userUuid: string,
  insertData: z.infer<typeof serverDatabaseRowsInsertSchema>,
): Promise<number> => {
  const { data } = await axiosInstance.post(
    `/api/client/servers/${uuid}/databases/instances/${instanceUuid}/databases/${databaseUuid}/explorer/rows/insert`,
    serializeForApi(serverDatabaseRowsInsertSchema.extend({ userUuid: z.string() }), { ...insertData, userUuid }),
    msgpackConfig,
  );
  return data.affected;
};
