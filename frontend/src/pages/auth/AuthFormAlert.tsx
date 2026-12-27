import { CircleAlert, TriangleAlert, X } from 'lucide-react';
import * as React from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert.tsx';
import { Button } from '@/components/ui/button.tsx';
import { cn } from '@/lib/utils.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

interface AuthFormAlertProps {
  message: React.ReactNode;
  title?: React.ReactNode;
  onClose?: () => void;
  variant?: 'default' | 'warning' | 'destructive';
  className?: string;
  'data-slot'?: string;
}

export default function AuthFormAlert({
  message,
  title,
  onClose,
  variant = 'destructive',
  className,
  'data-slot': dataSlot,
}: AuthFormAlertProps) {
  const { t } = useTranslations();
  const Icon = variant === 'warning' ? TriangleAlert : CircleAlert;

  return (
    <Alert variant={variant} data-slot={dataSlot} className={cn(onClose && 'pr-10', className)}>
      <Icon />
      {title ? (
        <>
          <AlertTitle>{title}</AlertTitle>
          <AlertDescription>{message}</AlertDescription>
        </>
      ) : (
        <AlertTitle className='line-clamp-none'>{message}</AlertTitle>
      )}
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
