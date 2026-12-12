import { useEffect } from 'react';
import { UseAsyncFormOptions, useAsyncForm } from '@/plugins/form/useAsyncForm.ts';

interface UseModalFormOptions<T extends Record<string, unknown>> extends Omit<UseAsyncFormOptions<T>, 'onSuccess'> {
  onClose: () => void;
  opened?: boolean;
  hydrate?: () => T | undefined;
  closeOnSuccess?: boolean;
}

export function useModalForm<T extends Record<string, unknown>>({
  onClose,
  opened,
  hydrate,
  closeOnSuccess = true,
  ...options
}: UseModalFormOptions<T>) {
  const close = () => {
    form.reset();
    onClose();
  };

  const { form, handleSubmit, loading, isDirty } = useAsyncForm<T>({
    ...options,
    onSuccess: closeOnSuccess ? close : undefined,
  });

  useEffect(() => {
    if (!opened) return;

    const hydrated = hydrate?.();
    if (hydrated) {
      form.setValues(hydrated);
      form.resetDirty(hydrated);
    } else {
      form.reset();
    }
  }, [opened]);

  const handleClose = () => {
    if (loading) return;
    close();
  };

  return { form, handleClose, handleSubmit, loading, isDirty };
}
