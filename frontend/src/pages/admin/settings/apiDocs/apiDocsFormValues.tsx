import { z } from 'zod';
import type { FieldDef } from '@/elements/form-engine/index.ts';
import TagsInput from '@/elements/input/TagsInput.tsx';
import { adminSettingsApiDocsSchema, isApiDocsPathPattern } from '@/lib/schemas/admin/settings.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type ApiDocsFormValues = z.infer<typeof adminSettingsApiDocsSchema>;

export const apiDocsEmptyFormValues: ApiDocsFormValues = {
  access: 'everyone',
  groups: [],
  hiddenPaths: [],
};

export const apiDocsToFormValues = (apiDocs: ApiDocsFormValues): Partial<ApiDocsFormValues> => ({ ...apiDocs });

export function useApiDocsFormFields(): FieldDef<ApiDocsFormValues>[] {
  const { t } = useTranslations();

  return [
    {
      type: 'select',
      name: 'access',
      label: t('pages.admin.settings.tabs.apiDocs.page.form.access', {}),
      description: t('pages.admin.settings.tabs.apiDocs.page.form.accessDescription', {}),
      required: true,
      options: [
        { label: t('pages.admin.settings.tabs.apiDocs.page.enum.access.everyone', {}), value: 'everyone' },
        { label: t('pages.admin.settings.tabs.apiDocs.page.enum.access.users', {}), value: 'users' },
        { label: t('pages.admin.settings.tabs.apiDocs.page.enum.access.admins', {}), value: 'admins' },
        { label: t('pages.admin.settings.tabs.apiDocs.page.enum.access.disabled', {}), value: 'disabled' },
      ],
    },
    {
      type: 'multiselect',
      name: 'groups',
      label: t('pages.admin.settings.tabs.apiDocs.page.form.groups', {}),
      description: t('pages.admin.settings.tabs.apiDocs.page.form.groupsDescription', {}),
      options: [
        { label: t('pages.admin.settings.tabs.apiDocs.page.enum.group.auth', {}), value: 'auth' },
        { label: t('pages.admin.settings.tabs.apiDocs.page.enum.group.client', {}), value: 'client' },
        { label: t('pages.admin.settings.tabs.apiDocs.page.enum.group.admin', {}), value: 'admin' },
        { label: t('pages.admin.settings.tabs.apiDocs.page.enum.group.remote', {}), value: 'remote' },
        { label: t('pages.admin.settings.tabs.apiDocs.page.enum.group.other', {}), value: 'other' },
      ],
    },
    {
      type: 'custom',
      name: 'hiddenPaths',
      colSpan: 'full',
      render: (f) => {
        const invalidPatterns = f.values.hiddenPaths.filter((pattern) => !isApiDocsPathPattern(pattern));

        return (
          <TagsInput
            label={t('pages.admin.settings.tabs.apiDocs.page.form.hiddenPaths', {})}
            description={t('pages.admin.settings.tabs.apiDocs.page.form.hiddenPathsDescription', {})}
            placeholder='e.g. /api/client/servers/*/files/**'
            allowReordering={false}
            value={f.values.hiddenPaths}
            onChange={(patterns) => f.setFieldValue('hiddenPaths', patterns)}
            invalidTags={invalidPatterns}
            error={
              invalidPatterns.length > 0
                ? t('pages.admin.settings.tabs.apiDocs.page.form.hiddenPathsInvalid', {})
                : undefined
            }
          />
        );
      },
    },
  ];
}
