import { ModalProps } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import duplicateSchedule from '@/api/server/schedules/duplicateSchedule.ts';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { serverScheduleSchema } from '@/lib/schemas/server/schedules.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';

const duplicateScheduleSchema = z.object({
  name: z.string().min(1).max(255),
});

type Props = ModalProps & {
  schedule: z.infer<typeof serverScheduleSchema>;
};

export default function ScheduleDuplicateModal({ schedule, ...props }: Props) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const server = useServerStore((state) => state.server);
  const queryClient = useQueryClient();

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<z.infer<typeof duplicateScheduleSchema>>({
    initialValues: {
      name: '',
    },
    schema: duplicateScheduleSchema,
    onClose: props.onClose,
    opened: props.opened,
    hydrate: () => ({ name: `${schedule.name} (copy)` }),
    onSubmit: async (values) => {
      await duplicateSchedule(server.uuid, schedule.uuid, values.name);
      addToast(t('pages.server.schedules.toast.duplicated', {}), 'success');
      queryClient.invalidateQueries({ queryKey: queryKeys.server(server.uuid).schedules.all() });
    },
  });

  return (
    <FormModal
      title={t('pages.server.schedules.modal.duplicateSchedule.title', {})}
      isDirty={isDirty}
      loading={loading}
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack>
        <TextInput withAsterisk label={t('common.form.newName', {})} {...form.getInputProps('name')} />

        <FormModalFooter
          submitLabel={t('common.button.duplicate', {})}
          loading={loading}
          disabled={!form.isValid()}
          onClose={handleClose}
        />
      </Stack>
    </FormModal>
  );
}
