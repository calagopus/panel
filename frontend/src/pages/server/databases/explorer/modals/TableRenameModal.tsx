import { ModalProps } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { serverDatabaseSchemaTableSchema, serverDatabaseTableRenameSchema } from '@/lib/schemas/server/databases.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useDatabaseExplorer } from '@/providers/contexts/databaseExplorerContext.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function TableRenameModal({
  table,
  onRenamed,
  ...props
}: ModalProps & {
  table: z.infer<typeof serverDatabaseSchemaTableSchema>;
  onRenamed: (name: string) => void;
}) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const { api, keys } = useDatabaseExplorer();
  const queryClient = useQueryClient();

  const values = serverDatabaseTableRenameSchema.pick({ name: true });

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<z.infer<typeof values>>({
    initialValues: { name: table.name },
    schema: values,
    onClose: props.onClose,
    opened: props.opened,
    hydrate: () => ({ name: table.name }),
    onSubmit: async (data) => {
      await api.renameTable({
        schema: table.schema,
        table: table.name,
        name: data.name,
      });
      await queryClient.invalidateQueries({ queryKey: keys.schema });
      addToast(t('pages.server.databases.explorer.modal.renameTable.toast.renamed', { table: data.name }), 'success');
      onRenamed(data.name);
    },
  });

  return (
    <FormModal
      title={t('pages.server.databases.explorer.modal.renameTable.title', {})}
      isDirty={isDirty}
      loading={loading}
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack>
        <TextInput
          withAsterisk
          label={t('pages.server.databases.explorer.form.tableName', {})}
          {...form.getInputProps('name')}
        />

        <FormModalFooter
          submitLabel={t('pages.server.databases.explorer.button.rename', {})}
          loading={loading}
          disabled={!form.isValid()}
          onClose={handleClose}
        />
      </Stack>
    </FormModal>
  );
}
