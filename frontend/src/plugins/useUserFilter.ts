import { useCallback } from 'react';
import { useSearchParams } from 'react-router';

function buildFilterSearch(searchParams: URLSearchParams, param: string, value: string): string {
  const next = new URLSearchParams(searchParams);
  next.set(param, value);
  return `?${next.toString()}`;
}

export function buildUserFilterSearch(searchParams: URLSearchParams, userUuid: string): string {
  return buildFilterSearch(searchParams, 'user', userUuid);
}

export function buildAdminApiKeyFilterSearch(searchParams: URLSearchParams, adminApiKeyUuid: string): string {
  return buildFilterSearch(searchParams, 'adminApiKey', adminApiKeyUuid);
}

function useSearchParamFilter(param: string) {
  const [searchParams, setSearchParams] = useSearchParams();

  const value = searchParams.get(param);

  const setValue = useCallback(
    (value: string | null) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (value) {
            next.set(param, value);
          } else {
            next.delete(param);
          }
          return next;
        },
        { replace: true },
      );
    },
    [param, setSearchParams],
  );

  return [value, setValue] as const;
}

export function useUserFilter() {
  const [filterUserUuid, setFilterUserUuid] = useSearchParamFilter('user');

  return { filterUserUuid, setFilterUserUuid };
}

export function useAdminApiKeyFilter() {
  const [filterAdminApiKeyUuid, setFilterAdminApiKeyUuid] = useSearchParamFilter('adminApiKey');

  return { filterAdminApiKeyUuid, setFilterAdminApiKeyUuid };
}
