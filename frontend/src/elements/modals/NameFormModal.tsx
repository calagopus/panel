import { ModalProps } from '@mantine/core';
import { ReactNode, useMemo } from 'react';
import { z } from 'zod';
import TextInput from '@/elements/input/TextInput.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModal from '@/elements/modals/FormModal.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { useModalForm } from '@/plugins/form/useModalForm.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

const defaultNameSchema = z.string().min(1);

interface NameFormModalProps extends Omit<ModalProps, 'title' | 'children' | 'onSubmit'> {
  title: string;
  label?: string;
  submitLabel: string;
  initialName: string;
  schema?: z.ZodString;
  onSubmit: (name: string) => Promise<unknown>;
  disabled?: boolean;
  children?: ReactNode;
}

export default function NameFormModal({
  title,
  label,
  submitLabel,
  initialName,
  schema = defaultNameSchema,
  onSubmit,
  disabled = false,
  children,
  ...props
}: NameFormModalProps) {
  const { t } = useTranslations();

  const formSchema = useMemo(() => z.object({ name: schema }), [schema]);

  const { form, handleClose, handleSubmit, loading, isDirty } = useModalForm<{ name: string }>({
    initialValues: { name: '' },
    schema: formSchema,
    opened: props.opened,
    hydrate: () => ({ name: initialName }),
    onClose: props.onClose,
    onSubmit: async ({ name }) => {
      await onSubmit(name);
    },
  });

  return (
    <FormModal
      title={title}
      isDirty={isDirty}
      loading={loading}
      {...props}
      onClose={handleClose}
      onSubmit={handleSubmit}
    >
      <Stack>
        <TextInput withAsterisk label={label ?? t('common.form.name', {})} {...form.getInputProps('name')} />

        {children}

        <FormModalFooter
          submitLabel={submitLabel}
          loading={loading}
          disabled={!form.isValid() || disabled}
          onClose={handleClose}
        />
      </Stack>
    </FormModal>
  );
}
