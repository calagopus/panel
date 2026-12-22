import { useForm } from '@mantine/form';
import { zod4Resolver } from 'mantine-form-zod-resolver';
import { z } from 'zod';
import updateApiDocsSettings from '@/api/admin/settings/updateApiDocsSettings.ts';
import AdminSubContentContainer from '@/elements/containers/AdminSubContentContainer.tsx';
import { FormEngine } from '@/elements/form-engine/index.ts';
import Group from '@/elements/layout/Group.tsx';
import { adminSettingsApiDocsSchema } from '@/lib/schemas/admin/settings.ts';
import { liveValidation } from '@/plugins/form/liveValidation.ts';
import { useFormDraft } from '@/plugins/form/useFormDraft.ts';
import { useHydrateForm } from '@/plugins/form/useHydrateForm.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useAdminStore } from '@/stores/admin.tsx';
import SettingsSaveButton from '../SettingsSaveButton.tsx';
import { useSettingsSection } from '../useSettingsSection.ts';
import { apiDocsEmptyFormValues, apiDocsToFormValues, useApiDocsFormFields } from './apiDocsFormValues.tsx';

type ApiDocsValues = z.infer<typeof adminSettingsApiDocsSchema>;

export default function ApiDocsContainer() {
  const { t } = useTranslations();
  const apiDocs = useAdminStore((state) => state.apiDocs);

  const form = useForm<ApiDocsValues>({
    initialValues: apiDocsEmptyFormValues,
    ...liveValidation,
    validate: zod4Resolver(adminSettingsApiDocsSchema),
  });

  useHydrateForm(form, apiDocs, apiDocsToFormValues);
  useFormDraft(form, 'apiDocs');

  const { loading, submit } = useSettingsSection({
    form,
    schema: adminSettingsApiDocsSchema,
    storeKey: 'apiDocs',
    update: updateApiDocsSettings,
    syncGlobalKey: 'apiDocs',
    successMessage: t('pages.admin.settings.tabs.apiDocs.page.toast.updated', {}),
  });

  const fields = useApiDocsFormFields();

  return (
    <AdminSubContentContainer title={t('pages.admin.settings.tabs.apiDocs.page.title', {})} titleOrder={2}>
      <form onSubmit={form.onSubmit(submit)}>
        <FormEngine form={form} fields={fields} />

        <Group mt='md'>
          <SettingsSaveButton loading={loading} disabled={!form.isValid()} />
        </Group>
      </form>
    </AdminSubContentContainer>
  );
}
