import { ModalProps } from '@mantine/core';
import { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import NameFormModal from '@/elements/modals/NameFormModal.tsx';
import { duplicateName } from '@/lib/format/duplicateName.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

interface ResourceDuplicateModalProps<T extends { uuid: string }> extends Omit<ModalProps, 'children'> {
  resourceName: string;
  sourceName: string;
  duplicate: (name: string) => Promise<T>;
  redirectTo?: (duplicated: T) => string;
  onDuplicated?: (duplicated: T) => void;
  maxLength?: number;
  disabled?: boolean;
  children?: ReactNode;
}

export default function ResourceDuplicateModal<T extends { uuid: string }>({
  resourceName,
  sourceName,
  duplicate,
  redirectTo,
  onDuplicated,
  maxLength,
  disabled = false,
  children,
  ...props
}: ResourceDuplicateModalProps<T>) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const navigate = useNavigate();

  return (
    <NameFormModal
      {...props}
      title={t('common.modal.duplicate.title', { resource: resourceName })}
      label={t('common.form.newName', {})}
      submitLabel={t('common.button.duplicate', {})}
      initialName={duplicateName(sourceName, maxLength)}
      disabled={disabled}
      onSubmit={async (name) => {
        const duplicated = await duplicate(name);

        addToast(t('common.toast.duplicated', { resource: resourceName }), 'success');
        onDuplicated?.(duplicated);
        if (redirectTo) navigate(redirectTo(duplicated));
      }}
    >
      {children}
    </NameFormModal>
  );
}
