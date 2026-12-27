import { CircleAlert, X } from 'lucide-react';
import * as React from 'react';
import { Alert, AlertTitle } from '@/components/ui/alert.tsx';
import { Button } from '@/components/ui/button.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

interface AuthFormAlertProps {
  message: React.ReactNode;
  onClose?: () => void;
  variant?: 'default' | 'destructive';
  'data-slot'?: string;
}

export default function AuthFormAlert({
  message,
  onClose,
  variant = 'destructive',
  'data-slot': dataSlot,
}: AuthFormAlertProps) {
  const { t } = useTranslations();

  return (
    <Alert variant={variant} data-slot={dataSlot} className={onClose ? 'pr-10' : undefined}>
      <CircleAlert />
      <AlertTitle className='line-clamp-none'>{message}</AlertTitle>
      {onClose && (
        <Button
          type='button'
          variant='ghost'
          size='icon'
          className='absolute right-2 top-2 size-6'
          aria-label={t('common.alert.dismissError', {})}
          onClick={onClose}
        >
          <X />
        </Button>
      )}
    </Alert>
  );
}
