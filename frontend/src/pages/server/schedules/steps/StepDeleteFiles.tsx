import { UseFormReturnType } from '@mantine/form';
import { z } from 'zod';
import Switch from '@/elements/input/Switch.tsx';
import TagsInput from '@/elements/input/TagsInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import { serverScheduleStepUpdateSchema } from '@/lib/schemas/server/schedules.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import ScheduleDynamicParameterInput from '../forms/ScheduleDynamicParameterInput.tsx';

export default function StepDeleteFiles({
  form,
}: {
  form: UseFormReturnType<z.infer<typeof serverScheduleStepUpdateSchema>>;
}) {
  const { t } = useTranslations();

  return (
    <Stack>
      <ScheduleDynamicParameterInput
        withAsterisk
        label={t('pages.server.schedules.form.rootPath', {})}
        placeholder={t('pages.server.schedules.form.rootPath', {})}
        value={form.getInputProps('action.root').value}
        error={form.getInputProps('action.root').error}
        onChange={(v) => form.setFieldValue('action.root', v)}
      />
      <TagsInput
        withAsterisk
        label={t('pages.server.schedules.steps.deleteFiles.form.filesToDelete', {})}
        placeholder={t('pages.server.schedules.steps.deleteFiles.form.filesToDelete', {})}
        {...form.getInputProps('action.files')}
      />
      <Switch
        label={t('pages.server.schedules.form.wildcards', {})}
        description={t('pages.server.schedules.form.wildcardsDescription', {})}
        {...form.getInputProps('action.wildcards', { type: 'checkbox' })}
      />
      <Switch
        label={t('pages.server.schedules.steps.deleteFiles.form.trash', {})}
        description={t('pages.server.schedules.steps.deleteFiles.form.trashDescription', {})}
        {...form.getInputProps('action.trash', { type: 'checkbox' })}
      />
      <Switch
        label={t('pages.server.schedules.form.ignoreFailure', {})}
        {...form.getInputProps('action.ignoreFailure', { type: 'checkbox' })}
      />
    </Stack>
  );
}
