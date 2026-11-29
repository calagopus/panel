import { z } from 'zod';
import { axiosInstance } from '@/api/axios.ts';
import { adminSettingsEmailUpdateSchema } from '@/lib/schemas/admin/settings.ts';
import { formExtensionSchemas, serializeForApi } from '@/lib/serialization/api-transform.ts';

export default async (data: z.infer<typeof adminSettingsEmailUpdateSchema>): Promise<void> => {
  await axiosInstance.put('/api/admin/settings', {
    mail_mode: serializeForApi(adminSettingsEmailUpdateSchema, data, [
      ...formExtensionSchemas('admin.settings.email.sendmail'),
      ...formExtensionSchemas('admin.settings.email.smtp'),
      ...formExtensionSchemas('admin.settings.email.file'),
    ]),
  });
};
