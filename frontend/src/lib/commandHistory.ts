import { safeLocalStorageGet, safeLocalStorageSet } from '@/lib/safeStorage.ts';

const HISTORY_KEY_PREFIX = 'terminal_command_history_';

export const commandHistoryKey = (userUuid: string, serverUuid: string) =>
  `${HISTORY_KEY_PREFIX}${userUuid}_${serverUuid}`;

export function readCommandHistory(key: string): string[] {
  const saved = safeLocalStorageGet(key);
  if (!saved) return [];

  try {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error('Failed to parse terminal history:', e);
    return [];
  }
}

export function writeCommandHistory(key: string, history: string[]): void {
  safeLocalStorageSet(key, JSON.stringify(history));
}

export function clearCommandHistory(): void {
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key?.startsWith(HISTORY_KEY_PREFIX)) localStorage.removeItem(key);
    }
  } catch {
    // storage blocked, nothing to clear
  }
}
