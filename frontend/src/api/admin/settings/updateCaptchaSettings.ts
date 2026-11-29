import { z } from 'zod';
import { axiosInstance } from '@/api/axios.ts';
import { adminSettingsCaptchaProviderUpdateSchema } from '@/lib/schemas/admin/settings.ts';
import { formExtensionSchemas, serializeForApi } from '@/lib/serialization/api-transform.ts';

export default async (data: z.infer<typeof adminSettingsCaptchaProviderUpdateSchema>): Promise<void> => {
  await axiosInstance.put('/api/admin/settings', {
    captcha_provider: serializeForApi(adminSettingsCaptchaProviderUpdateSchema, data, [
      ...formExtensionSchemas('admin.settings.captcha.hcaptcha'),
      ...formExtensionSchemas('admin.settings.captcha.recaptcha'),
      ...formExtensionSchemas('admin.settings.captcha.turnstile'),
      ...formExtensionSchemas('admin.settings.captcha.friendlyCaptcha'),
      ...formExtensionSchemas('admin.settings.captcha.cap'),
    ]),
  });
};
