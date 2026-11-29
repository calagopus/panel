type Endpoints<S> = S extends unknown ? { [K in keyof S]?: (stored: S[K], value: S[K]) => boolean } : never;

// absent keeps a stored secret, null clears it
export const secretPatch = (value: string | null | undefined, clear?: boolean) => (clear ? null : (value ?? undefined));

export const blankSecrets = (secrets: Record<string, true>): Record<string, null> =>
  Object.fromEntries(Object.keys(secrets).map((key) => [key, null]));

// mirrors the backend's `#[secrets(endpoint)]`: stored secrets are only kept for the same variant and endpoint
export const storedSecretsKept = <S extends Record<string, unknown>>(
  stored: S | null | undefined,
  values: Record<string, unknown> | null | undefined,
  endpoints: Endpoints<S> = {} as Endpoints<S>,
): boolean => {
  if (!stored || !values || stored.type !== values.type) return false;

  return Object.entries(endpoints).every(
    ([field, same]) =>
      !(field in stored) || (same as (stored: unknown, value: unknown) => boolean)(stored[field], values[field]),
  );
};
