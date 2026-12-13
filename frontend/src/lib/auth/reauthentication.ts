import { z } from 'zod';
import { reauthenticationLevel } from '@/lib/schemas/user.ts';

export type ReauthenticationLevel = z.infer<typeof reauthenticationLevel>;

export interface ReauthenticationPrompt {
  open: (level: ReauthenticationLevel) => Promise<boolean>;
  raise: (level: ReauthenticationLevel) => void;
}

let prompt: ReauthenticationPrompt | null = null;
let pending: { level: ReauthenticationLevel; confirmed: Promise<boolean> } | null = null;

export function setReauthenticationPrompt(next: ReauthenticationPrompt | null) {
  prompt = next;
}

export function hasReauthenticationPrompt(): boolean {
  return prompt !== null;
}

export function satisfiesReauthentication(
  current: ReauthenticationLevel | null,
  required: ReauthenticationLevel,
): boolean {
  return current === 'full' || current === required;
}

/**
 * Asks the user to confirm their identity, resolving to whether they did. Concurrent requests share
 * one prompt, raised to the strongest level any of them needs.
 */
export function requestReauthentication(level: ReauthenticationLevel): Promise<boolean> {
  if (!prompt) return Promise.resolve(false);

  if (pending) {
    if (!satisfiesReauthentication(pending.level, level)) {
      pending.level = level;
      prompt.raise(level);
    }

    return pending.confirmed;
  }

  const confirmed = prompt.open(level).finally(() => {
    pending = null;
  });
  pending = { level, confirmed };

  return confirmed;
}
