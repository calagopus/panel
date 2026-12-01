import { useCallback, useState } from 'react';

export function useModalState<T extends string>() {
  const [current, setCurrent] = useState<T | null>(null);

  const open = useCallback((name: T) => setCurrent(name), []);
  const close = useCallback(() => setCurrent(null), []);

  return {
    current,
    open,
    close,
    is: (name: T) => current === name,
    bind: (name: T) => ({ opened: current === name, onClose: close }),
  };
}
