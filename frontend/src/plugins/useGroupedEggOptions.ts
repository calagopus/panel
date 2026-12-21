import getAllEggs from '@/api/admin/nests/getAllEggs.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useAdminCan } from '@/plugins/usePermissions.ts';

export interface EggOptionGroup {
  group: string;
  nestUuid: string;
  items: { label: string; value: string }[];
}

const EMPTY_GROUPS: EggOptionGroup[] = [];

export function useGroupedEggOptions() {
  const canReadEggs = useAdminCan('eggs.read');

  const { data, loading } = useResource<EggOptionGroup[]>({
    queryKey: queryKeys.admin.eggs.grouped(),
    queryFn: () =>
      getAllEggs().then((nests) =>
        nests.map((nest) => ({
          group: nest.nest.name,
          nestUuid: nest.nest.uuid,
          items: nest.eggs.map((egg) => ({ label: egg.name, value: egg.uuid })),
        })),
      ),
    enabled: canReadEggs,
  });

  return { eggOptions: data ?? EMPTY_GROUPS, loaded: data !== undefined, loading };
}
