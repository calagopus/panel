import { ModalProps } from '@mantine/core';
import { useEffect } from 'react';
import { z } from 'zod';
import updateEggUsingUrl from '@/api/admin/nests/eggs/updateEggUsingUrl.ts';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { adminEggSchema } from '@/lib/schemas/admin/eggs.ts';
import { adminNestSchema } from '@/lib/schemas/admin/nests.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function EggUpdateUrlModal({
  nest,
  egg,
  onUpdated,
  ...props
}: ModalProps & {
  nest: z.infer<typeof adminNestSchema>;
  egg: z.infer<typeof adminEggSchema>;
  onUpdated: () => void | Promise<void>;
}) {
  const { t } = useTranslations();

  const { form, handleClose, handleSubmit, loading } = useModalForm<{ url: string }>({
    initialValues: { url: '' },
    onClose: props.onClose,
    onSubmit: async ({ url }) => {
      await updateEggUsingUrl(nest.uuid, egg.uuid, url);
      await onUpdated();
    },
  });

  useEffect(() => {
    if (props.opened) form.reset();
  }, [props.opened]);

  return (
    <FormModal
      title={t('pages.admin.nests.tabs.eggs.page.modal.updateUrl.title', {})}
      loading={loading}
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack>
        <TextInput
          withAsterisk
          label={t('common.form.url', {})}
          description={t('pages.admin.nests.tabs.eggs.page.modal.updateUrl.urlDescription', {})}
          placeholder='https://example.com/egg.json'
          key={form.key('url')}
          {...form.getInputProps('url')}
        />

        <FormModalFooter
          submitLabel={t('common.button.update', {})}
          loading={loading}
          disabled={form.getValues().url.length < 1}
          onClose={handleClose}
        />
      </Stack>
    </FormModal>
  );
}
