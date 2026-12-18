import { useResource } from '@/plugins/resource/useResource.ts';

export function useUnfilteredTotal(
  queryKey: readonly unknown[],
  fetcher: (page: number, search: undefined, perPage: number) => Promise<{ total: number }>,
): number | undefined {
  const { data } = useResource({
    queryKey: [...queryKey, 'count'],
    queryFn: () => fetcher(1, undefined, 1),
    silent: true,
  });

  return data?.total;
}
