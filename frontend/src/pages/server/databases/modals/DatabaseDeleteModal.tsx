import { ModalProps } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import deleteDatabase from '@/api/server/databases/deleteDatabase.ts';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import Text from '@/elements/typography/Text.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { serverDatabaseSchema } from '@/lib/schemas/server/databases.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';

type Props = ModalProps & {
  database: z.infer<typeof serverDatabaseSchema>;
};

export default function DatabaseDeleteModal({ database, ...props }: Props) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const server = useServerStore((state) => state.server);
  const queryClient = useQueryClient();

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm({
    initialValues: { name: '' },
    validate: { name: (value) => (value !== database.name ? t('common.form.rule.nameMismatch', {}) : null) },
    onClose: props.onClose,
    onSubmit: async () => {
      await deleteDatabase(server.uuid, database.uuid);
      addToast(t('pages.server.databases.modal.deleteDatabase.toast.deleted', {}), 'success');
      queryClient.invalidateQueries({ queryKey: queryKeys.server(server.uuid).databases.all() });
    },
  });

  return (
    <FormModal
      title={t('pages.server.databases.modal.deleteDatabase.title', {})}
      isDirty={isDirty}
      loading={loading}
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack>
        <Text component='div'>
          {t('pages.server.databases.modal.deleteDatabase.content', { name: database.name }).md()}
        </Text>

        <TextInput
          withAsterisk
          label={t('pages.server.databases.form.databaseName', {})}
          {...form.getInputProps('name')}
        />

        <FormModalFooter
          submitLabel={t('common.button.delete', {})}
          submitColor='red'
          loading={loading}
          disabled={!form.isValid()}
          onClose={handleClose}
        />
      </Stack>
    </FormModal>
  );
}
