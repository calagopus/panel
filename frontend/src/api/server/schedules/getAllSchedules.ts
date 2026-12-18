import { z } from 'zod';
import getSchedules from '@/api/server/schedules/getSchedules.ts';
import { serverScheduleSchema } from '@/lib/schemas/server/schedules.ts';

const MAX_PER_PAGE = 100;

export default async (uuid: string): Promise<z.infer<typeof serverScheduleSchema>[]> => {
  const schedules: z.infer<typeof serverScheduleSchema>[] = [];

  for (let page = 1; ; page++) {
    const { data, total } = await getSchedules(uuid, page, undefined, MAX_PER_PAGE);
    schedules.push(...data);

    if (data.length === 0 || schedules.length >= total) return schedules;
  }
};
