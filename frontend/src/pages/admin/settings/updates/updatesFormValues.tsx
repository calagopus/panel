import { z } from 'zod';
import type { FieldDef } from '@/elements/form-engine/index.ts';
import { adminSettingsUpdatesSchema, adminSettingsUpdatesUpdateSchema } from '@/lib/schemas/admin/settings.ts';
import { secretPatch } from '@/lib/secrets.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type UpdatesFormValues = z.infer<typeof adminSettingsUpdatesUpdateSchema>;

export const updatesEmptyFormValues: UpdatesFormValues = {
  wingsReleaseToken: null,
  clearWingsReleaseToken: false,
  dbAgentReleaseToken: null,
  clearDbAgentReleaseToken: false,
};

export const updatesToFormValues = (
  updates: z.infer<typeof adminSettingsUpdatesSchema>,
): Partial<UpdatesFormValues> => ({
  ...updates,
  wingsReleaseToken: null,
  clearWingsReleaseToken: false,
  dbAgentReleaseToken: null,
  clearDbAgentReleaseToken: false,
});

export const updatesFormValuesToPayload = ({
  clearWingsReleaseToken,
  clearDbAgentReleaseToken,
  ...values
}: UpdatesFormValues): UpdatesFormValues => ({
  wingsReleaseToken: secretPatch(values.wingsReleaseToken, clearWingsReleaseToken),
  dbAgentReleaseToken: secretPatch(values.dbAgentReleaseToken, clearDbAgentReleaseToken),
});

export function useUpdatesFormFields({
  wingsReleaseTokenKept = false,
  dbAgentReleaseTokenKept = false,
}: { wingsReleaseTokenKept?: boolean; dbAgentReleaseTokenKept?: boolean } = {}): FieldDef<UpdatesFormValues>[] {
  const { t } = useTranslations();

  return [
    {
      type: 'secret',
      name: 'wingsReleaseToken',
      label: t('pages.admin.settings.tabs.updates.page.form.wingsReleaseToken', {}),
      stored: wingsReleaseTokenKept,
      clearName: 'clearWingsReleaseToken',
    },
    {
      type: 'secret',
      name: 'dbAgentReleaseToken',
      label: t('pages.admin.settings.tabs.updates.page.form.dbAgentReleaseToken', {}),
      stored: dbAgentReleaseTokenKept,
      clearName: 'clearDbAgentReleaseToken',
    },
  ];
}
