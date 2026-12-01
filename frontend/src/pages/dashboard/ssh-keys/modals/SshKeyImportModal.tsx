import { ModalProps } from '@mantine/core';
import { z } from 'zod';
import importSshKeys from '@/api/me/ssh-keys/importSshKeys.ts';
import Select from '@/elements/input/Select.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { mappingToSelectData, sshKeyProviderLabelMapping } from '@/lib/enums.ts';
import { ignorePasswordManagerProps } from '@/lib/passwordManager.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userSshKeyImportSchema } from '@/lib/schemas/user/sshKeys.ts';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function SshKeyImportModal(props: ModalProps) {
  const { t, tItem } = useTranslations();
  const toastAction = useToastAction();

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<z.infer<typeof userSshKeyImportSchema>>({
    initialValues: {
      provider: 'github',
      username: '',
    },
    schema: userSshKeyImportSchema,
    onClose: props.onClose,
    onSubmit: async (values) => {
      await toastAction(importSshKeys(values), {
        success: (keys) =>
          t('pages.account.sshKeys.modal.importSshKeys.toast.created', { sshKeys: tItem('sshKey', keys.length) }),
        invalidate: [queryKeys.user.sshKeys.all()],
      });
    },
  });

  return (
    <FormModal
      title={t('pages.account.sshKeys.modal.importSshKeys.title', {})}
      isDirty={isDirty}
      loading={loading}
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack>
        <div className='grid grid-cols-3 gap-2'>
          <Select
            withAsterisk
            label={t('common.form.provider', {})}
            data={mappingToSelectData(sshKeyProviderLabelMapping)}
            {...form.getInputProps('provider')}
          />

          <TextInput
            withAsterisk
            label={t('common.form.username', {})}
            className='col-span-2'
            {...ignorePasswordManagerProps}
            {...form.getInputProps('username')}
          />
        </div>

        <FormModalFooter
          submitLabel={t('common.button.import', {})}
          loading={loading}
          disabled={!form.isValid()}
          onClose={handleClose}
        />
      </Stack>
    </FormModal>
  );
}
