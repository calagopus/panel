import { useState } from 'react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import importSchedule from '@/api/server/schedules/importSchedule.ts';
import UnstyledButton from '@/elements/buttons/UnstyledButton.tsx';
import Icon from '@/elements/data-display/Icon.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import Text from '@/elements/typography/Text.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import {
  serverScheduleConditionSchema,
  serverScheduleStepActionSchema,
  serverScheduleTriggerSchema,
} from '@/lib/schemas/server/schedules.ts';
import { serializeForApi } from '@/lib/serialization/api-transform.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';
import { TemplateId, templateIds, templates } from '../lib/templates.ts';
import { MAX_NAME_LENGTH } from '../ScheduleControls.tsx';

const formSchema = z.object({ name: z.string().trim().min(1).max(MAX_NAME_LENGTH) });

const exportedScheduleSchema = z.object({
  name: z.string(),
  enabled: z.boolean(),
  triggers: z.array(serverScheduleTriggerSchema),
  condition: serverScheduleConditionSchema,
  steps: z.array(z.object({ action: serverScheduleStepActionSchema, order: z.number() })),
});

export default function CreateScheduleModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const { t } = useTranslations();
  const navigate = useNavigate();
  const toastAction = useToastAction();
  const server = useServerStore((state) => state.server);
  const [template, setTemplate] = useState<TemplateId>('blank');

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<z.infer<typeof formSchema>>({
    initialValues: { name: '' },
    schema: formSchema,
    opened,
    onClose,
    onSubmit: async ({ name }) => {
      const { triggers, actions } = templates[template];

      const schedule = await toastAction(
        importSchedule(
          server.uuid,
          serializeForApi(exportedScheduleSchema, {
            name: name.trim(),
            enabled: true,
            triggers,
            condition: { type: 'none' },
            steps: actions.map((action, index) => ({ action, order: index + 1 })),
          }) as object,
        ),
        {
          success: t('pages.server.schedules.toast.created', {}),
          invalidate: [queryKeys.server(server.uuid).schedules.all()],
        },
      );

      navigate(`/server/${server.uuidShort}/schedules/${schedule.uuid}`);
    },
  });

  const available = templateIds.filter((id) => id !== 'backup' || server.featureLimits.backups > 0);

  return (
    <FormModal
      size='lg'
      opened={opened}
      title={t('pages.server.schedules.modal.createSchedule.title', {})}
      isDirty={isDirty}
      loading={loading}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack>
        <TextInput
          withAsterisk
          data-autofocus
          label={t('pages.server.schedules.form.scheduleName', {})}
          maxLength={MAX_NAME_LENGTH}
          {...form.getInputProps('name')}
        />

        <div role='radiogroup' aria-label={t('pages.server.schedules.create.startFrom', {})}>
          <Text size='sm' fw={500} mb={4}>
            {t('pages.server.schedules.create.startFrom', {})}
          </Text>
          <div className='grid gap-2 sm:grid-cols-2'>
            {available.map((id) => (
              <UnstyledButton
                key={id}
                type='button'
                role='radio'
                aria-checked={template === id}
                className={`flex! items-start gap-3 rounded-md border! p-3! ${
                  template === id
                    ? 'border-(--mantine-primary-color-filled)! bg-(--mantine-primary-color-light)!'
                    : 'border-(--mantine-color-default-border)! hover:bg-(--mantine-color-default-hover)!'
                }`}
                onClick={() => setTemplate(id)}
              >
                <Icon icon={templates[id].icon} className='mt-1 w-4! shrink-0' />
                <span>
                  <Text component='span' display='block' size='sm' fw={600}>
                    {t(`pages.server.schedules.create.template.${id}.title`, {})}
                  </Text>
                  <Text component='span' display='block' size='xs' c='dimmed'>
                    {t(`pages.server.schedules.create.template.${id}.description`, {})}
                  </Text>
                </span>
              </UnstyledButton>
            ))}
          </div>
        </div>

        <FormModalFooter
          submitLabel={t('common.button.create', {})}
          loading={loading}
          disabled={!form.isValid()}
          onClose={handleClose}
        />
      </Stack>
    </FormModal>
  );
}
