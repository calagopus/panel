import { DefaultMantineColor } from '@mantine/core';
import { ReactNode } from 'react';
import Button from '@/elements/buttons/Button.tsx';
import { ModalFooter } from '@/elements/modals/Modal.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

interface FormModalFooterProps {
  submitLabel: string;
  onClose: () => void;
  loading?: boolean;
  disabled?: boolean;
  submitColor?: DefaultMantineColor;
  closeLabel?: string;
  onSubmit?: () => void;
  children?: ReactNode;
}

export default function FormModalFooter({
  submitLabel,
  onClose,
  loading,
  disabled,
  submitColor,
  closeLabel,
  onSubmit,
  children,
}: FormModalFooterProps) {
  const { t } = useTranslations();

  return (
    <ModalFooter>
      {children}

      <Button
        type={onSubmit ? 'button' : 'submit'}
        onClick={onSubmit}
        color={submitColor}
        loading={loading}
        disabled={disabled}
      >
        {submitLabel}
      </Button>
      <Button variant='default' onClick={onClose}>
        {closeLabel ?? t('common.button.close', {})}
      </Button>
    </ModalFooter>
  );
}
