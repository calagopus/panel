import { ModalProps } from '@mantine/core';
import { z } from 'zod';
import recreateDatabaseInstanceDatabase from '@/api/server/databases/instances/recreateDatabaseInstanceDatabase.ts';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import Text from '@/elements/typography/Text.tsx';
import {
  serverDatabaseInstanceDatabaseSchema,
  serverDatabaseInstanceSchema,
} from '@/lib/schemas/server/databaseInstances.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';

type Props = ModalProps & {
  instance: z.infer<typeof serverDatabaseInstanceSchema>;
  database: z.infer<typeof serverDatabaseInstanceDatabaseSchema>;
  onRecreated: () => void;
};

export default function DatabaseInstanceDatabaseRecreateModal({ instance, database, onRecreated, ...props }: Props) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const server = useServerStore((state) => state.server);

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm({
    initialValues: { name: '' },
    validate: { name: (value) => (value !== database.name ? t('common.form.rule.nameMismatch', {}) : null) },
    onClose: props.onClose,
    onSubmit: async () => {
      await recreateDatabaseInstanceDatabase(server.uuid, instance.uuid, database.uuid);
      addToast(t('pages.server.databases.instance.databases.toast.recreated', {}), 'success');
      onRecreated();
    },
  });

  return (
    <FormModal
      title={t('pages.server.databases.instance.databases.modal.recreateDatabase.title', {})}
      isDirty={isDirty}
      loading={loading}
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack>
        <Text>
          {t('pages.server.databases.instance.databases.modal.recreateDatabase.content', { name: database.name }).md()}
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
