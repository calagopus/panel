import { useCallback, useState } from 'react';
import { commandHistoryKey, readCommandHistory, writeCommandHistory } from '@/lib/commandHistory.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';

export function useCommandHistory(serverUuid: string) {
  const { user } = useAuth();
  const storageKey = commandHistoryKey(user!.uuid, serverUuid);

  const [history, setHistory] = useState(() => readCommandHistory(storageKey));
  const [historyIndex, setHistoryIndex] = useState(-1);

  const [loadedKey, setLoadedKey] = useState(storageKey);
  if (loadedKey !== storageKey) {
    setLoadedKey(storageKey);
    setHistory(readCommandHistory(storageKey));
    setHistoryIndex(-1);
  }

  const navigatePrevious = useCallback(() => {
    const newIndex = Math.min(historyIndex + 1, history.length - 1);
    setHistoryIndex(newIndex);
    return history[newIndex] || '';
  }, [history, historyIndex]);

  const navigateNext = useCallback(() => {
    const newIndex = Math.max(historyIndex - 1, -1);
    setHistoryIndex(newIndex);
    return history[newIndex] || '';
  }, [history, historyIndex]);

  const recordCommand = useCallback(
    (command: string) => {
      if (history[0] !== command) {
        const next = [command, ...history].slice(0, 32);
        setHistory(next);
        writeCommandHistory(storageKey, next);
      }
      setHistoryIndex(-1);
    },
    [history, storageKey],
  );

  return { history, historyIndex, navigatePrevious, navigateNext, recordCommand };
}
