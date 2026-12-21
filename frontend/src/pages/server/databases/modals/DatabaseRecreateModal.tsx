import { ModalProps } from '@mantine/core';
import { z } from 'zod';
import recreateDatabase from '@/api/server/databases/recreateDatabase.ts';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import Text from '@/elements/typography/Text.tsx';
import { serverDatabaseSchema } from '@/lib/schemas/server/databases.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';

type Props = ModalProps & {
  database: z.infer<typeof serverDatabaseSchema>;
  onRecreated: () => void;
};

export default function DatabaseRecreateModal({ database, onRecreated, ...props }: Props) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const server = useServerStore((state) => state.server);

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm({
    initialValues: { name: '' },
    validate: { name: (value) => (value !== database.name ? t('common.form.rule.nameMismatch', {}) : null) },
    onClose: props.onClose,
    onSubmit: async () => {
      await recreateDatabase(server.uuid, database.uuid);
      addToast(t('pages.server.databases.modal.recreateDatabase.toast.recreated', {}), 'success');
      onRecreated();
    },
  });

  return (
    <FormModal
      title={t('pages.server.databases.modal.recreateDatabase.title', {})}
      isDirty={isDirty}
      loading={loading}
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack>
        <Text component='div'>
          {t('pages.server.databases.modal.recreateDatabase.content', { name: database.name }).md()}
        </Text>

        <TextInput
          withAsterisk
          label={t('pages.server.databases.form.databaseName', {})}
          {...form.getInputProps('name')}
        />

        <FormModalFooter
          submitLabel={t('common.button.recreate', {})}
          submitColor='red'
          loading={loading}
          disabled={!form.isValid()}
          onClose={handleClose}
        />
      </Stack>
    </FormModal>
  );
}
