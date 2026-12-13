import getReauthentication from '@/api/me/account/reauthentication/getReauthentication.ts';
import {
  type ReauthenticationLevel,
  requestReauthentication,
  satisfiesReauthentication,
} from '@/lib/auth/reauthentication.ts';

/** Confirms up front, for flows where retrying a refused request is not possible (an OAuth redirect) or not wanted. */
export async function ensureReauthentication(level: ReauthenticationLevel): Promise<boolean> {
  const { level: current } = await getReauthentication();
  if (satisfiesReauthentication(current, level)) return true;

  return requestReauthentication(level);
}
