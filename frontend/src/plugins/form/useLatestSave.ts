import debounce from 'debounce';
import { useEffect, useMemo, useRef } from 'react';

interface UseLatestSaveOptions<T> {
  saved: T;
  save: (value: T) => Promise<void>;
  onError: (error: unknown, value: T, superseded: boolean) => void;
  delay?: number;
}

export function useLatestSave<T>({ saved, save, onError, delay = 0 }: UseLatestSaveOptions<T>) {
  type Request = Pick<UseLatestSaveOptions<T>, 'save' | 'onError'> & { value: T };

  const savedRef = useRef(saved);
  const nextRef = useRef<Request | null>(null);
  const savingRef = useRef(false);

  useEffect(() => {
    savedRef.current = saved;
  }, [saved]);

  const schedule = useMemo(() => {
    const run = async (): Promise<void> => {
      if (savingRef.current) return;
      savingRef.current = true;

      while (nextRef.current) {
        const { value, save, onError } = nextRef.current;
        nextRef.current = null;
        if (value === savedRef.current) continue;

        try {
          await save(value);
          savedRef.current = value;
        } catch (error) {
          onError(error, value, nextRef.current !== null || debounced.isPending);
        }
      }

      savingRef.current = false;
    };

    const debounced = debounce((request: Request): void => {
      nextRef.current = request;
      run();
    }, delay);

    return debounced;
  }, [delay]);

  useEffect(() => () => schedule.flush(), [schedule]);

  return {
    requestSave: (value: T) => schedule({ value, save, onError }),
    cancelSave: () => {
      schedule.clear();
      nextRef.current = null;
    },
  };
}
