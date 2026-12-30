import { useEffect } from 'react';

const MAX_TIMEOUT_MS = 2 ** 31 - 1;

export function useRefreshAt(at: Date | null | undefined, now: number, refresh: (now: number) => void) {
  const time = at?.getTime();

  useEffect(() => {
    if (time === undefined) return;

    const delay = Math.min(Math.max(time - Date.now() + 500, 1000), MAX_TIMEOUT_MS);
    const timer = setTimeout(() => refresh(Date.now()), delay);

    return () => clearTimeout(timer);
  }, [time, now, refresh]);
}
