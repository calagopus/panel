import { z } from 'zod';
import { axiosInstance, msgpackConfig } from '@/api/axios.ts';
import { serverDatabaseBrowseSchema, serverDatabaseQueryResultSchema } from '@/lib/schemas/server/databases.ts';
import { parseFromApi, serializeForApi } from '@/lib/serialization/api-transform.ts';

export default async (
  uuid: string,
  instanceUuid: string,
  databaseUuid: string,
  userUuid: string,
  browseData: z.infer<typeof serverDatabaseBrowseSchema>,
): Promise<z.infer<typeof serverDatabaseQueryResultSchema>> => {
  const { data } = await axiosInstance.post(
    `/api/client/servers/${uuid}/databases/instances/${instanceUuid}/databases/${databaseUuid}/explorer/rows`,
    serializeForApi(serverDatabaseBrowseSchema.extend({ userUuid: z.string() }), { ...browseData, userUuid }),
    msgpackConfig,
  );
  return parseFromApi(serverDatabaseQueryResultSchema, data.result);
};
