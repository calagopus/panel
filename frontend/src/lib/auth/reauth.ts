export const PASSWORDLESS_PLACEHOLDER = 'aaa';

export function reauthPassword(user: { hasPassword: boolean } | null | undefined, password: string): string {
  return user?.hasPassword ? password : PASSWORDLESS_PLACEHOLDER;
}
