'use client';

import { Check, Copy } from 'lucide-react';
import * as React from 'react';
import { ClipboardCancelledError } from 'shared';
import { Button } from '@/components/ui/button.tsx';
import { copyToClipboard } from '@/lib/clipboard/copy.ts';
import { cn } from '@/lib/utils.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type CopyButtonState = 'idle' | 'copied' | 'error';

export interface CopyButtonProps extends Omit<React.ComponentProps<'button'>, 'value' | 'onCopy'> {
  value: string | (() => string);
  variant?: 'ghost' | 'outline';
  size?: 'sm' | 'md';
  timeout?: number;
  label?: string;
  copiedLabel?: string;
  errorLabel?: string;
  onCopy?: (value: string) => void;
  onCopyError?: (error: unknown) => void;
}

export function CopyButton({
  value,
  variant = 'ghost',
  size = 'md',
  timeout = 1500,
  label,
  copiedLabel,
  errorLabel,
  onCopy,
  onCopyError,
  onClick,
  className,
  children,
  ...props
}: CopyButtonProps) {
  const { t } = useTranslations();
  const resolvedLabel = label ?? t('common.button.copy', {});
  const resolvedCopiedLabel = copiedLabel ?? t('elements.copyOnClick.toast.copied', {});
  const resolvedErrorLabel = errorLabel ?? t('elements.copyOnClick.toast.failed', {});
  const [state, setState] = React.useState<CopyButtonState>('idle');
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  React.useEffect(() => () => clearTimeout(timer.current), []);

  const settle = (next: CopyButtonState) => {
    setState(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), timeout);
  };

  const handleCopy = async (event: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) return;

    try {
      const text = typeof value === 'function' ? value() : value;
      await copyToClipboard(text);
      settle('copied');
      onCopy?.(text);
    } catch (error) {
      if (error instanceof ClipboardCancelledError) {
        setState('idle');
        return;
      }

      settle('error');
      onCopyError?.(error);
    }
  };

  const copied = state === 'copied';
  const hasLabel = children != null;
  const announcement = { idle: '', copied: resolvedCopiedLabel, error: resolvedErrorLabel }[state];

  return (
    <>
      <Button
        type='button'
        variant={variant}
        size={hasLabel ? 'sm' : size === 'sm' ? 'icon-xs' : 'icon-sm'}
        data-slot='copy-button'
        data-state={state}
        aria-label={hasLabel ? undefined : resolvedLabel}
        onClick={handleCopy}
        className={cn(size === 'sm' ? '[&_svg]:size-3.5' : '[&_svg]:size-4', className)}
        {...props}
      >
        <span className='relative inline-flex items-center justify-center'>
          <Check
            className={cn(
              'transition-[opacity,scale] duration-150',
              copied ? 'scale-100 opacity-100' : 'scale-50 opacity-0',
            )}
          />
          <Copy
            className={cn(
              'absolute transition-[opacity,scale] duration-150',
              copied ? 'scale-50 opacity-0' : 'scale-100 opacity-100',
            )}
          />
        </span>
        {hasLabel && <span>{copied ? resolvedCopiedLabel : children}</span>}
      </Button>
      <span data-slot='copy-button-status' role='status' aria-live='polite' className='sr-only'>
        {announcement}
      </span>
    </>
  );
}
