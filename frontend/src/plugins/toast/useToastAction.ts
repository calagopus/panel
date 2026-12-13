import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { httpErrorToHuman, isCancelledError } from '@/api/axios.ts';
import { useToast } from '@/providers/ToastProvider.tsx';

interface ToastActionOptions<T> {
  success?: string | ((result: T) => string);
  invalidate?: readonly (readonly unknown[])[];
}

export function useToastAction() {
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const run = useCallback(
    async <T>(request: Promise<T> | (() => Promise<T>), { success, invalidate = [] }: ToastActionOptions<T> = {}) => {
      const result = await (typeof request === 'function' ? request() : request);

      for (const queryKey of invalidate) {
        queryClient.invalidateQueries({ queryKey });
      }
      if (success) {
        addToast(typeof success === 'function' ? success(result) : success, 'success');
      }

      return result;
    },
    [addToast, queryClient],
  );

  const safe = useCallback(
    <T>(request: Promise<T> | (() => Promise<T>), options?: ToastActionOptions<T>) =>
      run(request, options).catch((error) => {
        if (!isCancelledError(error)) addToast(httpErrorToHuman(error), 'error');
        return undefined;
      }),
    [run, addToast],
  );

  return Object.assign(run, { safe });
}
