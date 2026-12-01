import { faUpload } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ModalProps } from '@mantine/core';
import { ChangeEvent, useRef } from 'react';
import { z } from 'zod';
import createSshKey from '@/api/me/ssh-keys/createSshKey.ts';
import Button from '@/elements/buttons/Button.tsx';
import TextArea from '@/elements/input/TextArea.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userSshKeyCreateSchema } from '@/lib/schemas/user/sshKeys.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function SshKeyCreateModal(props: ModalProps) {
  const { t } = useTranslations();
  const toastAction = useToastAction();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<z.infer<typeof userSshKeyCreateSchema>>({
    initialValues: {
      name: '',
      publicKey: '',
    },
    schema: userSshKeyCreateSchema,
    onClose: props.onClose,
    onSubmit: async (values) => {
      await toastAction(createSshKey(values), {
        success: t('pages.account.sshKeys.modal.createSshKey.toast.created', {}),
        invalidate: [queryKeys.user.sshKeys.all()],
      });
    },
  });

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        form.setFieldValue('publicKey', content.trim());
        if (!form.values.name) {
          form.setFieldValue('name', file.name);
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <FormModal
      title={t('pages.account.sshKeys.modal.createSshKey.title', {})}
      isDirty={isDirty}
      loading={loading}
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack>
        <TextInput withAsterisk label={t('common.form.name', {})} {...form.getInputProps('name')} />

        <TextArea
          withAsterisk
          label={t('pages.account.sshKeys.modal.createSshKey.form.publicKey', {})}
          rows={3}
          resize='none'
          {...form.getInputProps('publicKey')}
        />

        <input
          type='file'
          ref={fileInputRef}
          style={{ display: 'none' }}
          onChange={handleFileUpload}
          accept='.pub,application/x-pem-file,text/plain'
        />
        <Button
          leftSection={<FontAwesomeIcon icon={faUpload} />}
          className='max-w-fit'
          onClick={() => fileInputRef.current?.click()}
        >
          {t('pages.account.sshKeys.modal.createSshKey.button.uploadKeyFile', {})}
        </Button>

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
