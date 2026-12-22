import { useMemo } from 'react';
import { Params, useParams } from 'react-router';

/**
 * Route params for use in API paths and links. React Router decodes them, so a crafted link could
 * otherwise smuggle `/`, `?` or `#` into a request and point it at a different endpoint. Real ids
 * are unaffected by the encoding.
 */
export function useRouteParams<Key extends string>(): Readonly<Params<Key>> {
  const params = useParams();

  return useMemo(
    () =>
      Object.fromEntries(
        Object.entries(params).map(([key, value]) => [
          key,
          key === '*' ? value : value && encodeURIComponent(value).replaceAll('%3A', ':'),
        ]),
      ) as Params<Key>,
    [params],
  );
}
