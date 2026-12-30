import getDatabaseInstances from '@/api/server/databases/instances/getDatabaseInstances.ts';
import Select from '@/elements/input/Select.tsx';
import { databaseAgentTypeLabelMapping } from '@/lib/enums.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useInfiniteSearchableResource } from '@/plugins/resource/useInfiniteSearchableResource.ts';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useServerStore } from '@/stores/server.ts';

interface DatabaseInstanceSelectProps {
  label: string;
  description?: string;
  placeholder?: string;
  nullable?: boolean;
  value: string | null | undefined;
  onChange: (value: string | null) => void;
  error?: string;
}

export default function DatabaseInstanceSelect({
  label,
  description,
  placeholder,
  nullable = false,
  value,
  onChange,
  error,
}: DatabaseInstanceSelectProps) {
  const serverUuid = useServerStore((state) => state.server.uuid);
  const canRead = useServerCan('database-instances.read');

  const instances = useInfiniteSearchableResource({
    queryKey: queryKeys.server(serverUuid).databases.instances.all(),
    fetcher: (page, search) => getDatabaseInstances(serverUuid, page, search),
    canRequest: canRead,
  });

  const options = instances.items.map((instance) => ({
    value: instance.uuid,
    label: `${instance.name} (${databaseAgentTypeLabelMapping[instance.type]})`,
  }));
  if (value && !instances.search && !options.some((option) => option.value === value)) {
    options.push({ value, label: value });
  }

  return (
    <Select
      label={label}
      description={description}
      placeholder={placeholder ?? label}
      withAsterisk={!nullable}
      clearable={nullable}
      searchable
      searchValue={instances.search}
      onSearchChange={instances.setSearch}
      infiniteScroll={instances.infiniteScroll}
      loading={instances.loading}
      data={options}
      value={value || null}
      error={error}
      onChange={onChange}
    />
  );
}
