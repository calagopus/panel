import { useQuery } from '@tanstack/react-query';
import getDatabaseHosts from '@/api/server/databases/getDatabaseHosts.ts';
import getDatabases from '@/api/server/databases/getDatabases.ts';
import getDatabaseInstances from '@/api/server/databases/instances/getDatabaseInstances.ts';
import getDatabaseInstanceTemplates from '@/api/server/databases/instances/getDatabaseInstanceTemplates.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { paginatedTableQueryKey } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useTablePerPage } from '@/plugins/resource/useTablePerPage.ts';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useServerStore } from '@/stores/server.ts';

export function useDatabaseRelevance() {
  const server = useServerStore((state) => state.server);

  const canReadClassic = useServerCan('databases.read');
  const canReadAgent = useServerCan('database-instances.read');
  const canCreateAgent = useServerCan('database-instances.create');
  const [perPage] = useTablePerPage();

  const databasesQuery = useQuery({
    queryKey: paginatedTableQueryKey(queryKeys.server(server.uuid).databases.all(), 1, '', perPage),
    queryFn: () => getDatabases(server.uuid, 1, '', perPage),
    enabled: canReadClassic,
  });

  const instancesQuery = useQuery({
    queryKey: paginatedTableQueryKey(queryKeys.server(server.uuid).databases.instances.all(), 1, '', perPage),
    queryFn: () => getDatabaseInstances(server.uuid, 1, '', perPage),
    enabled: canReadAgent,
  });

  const databases = databasesQuery.data;
  const instances = instancesQuery.data;

  const classicTotal = databases?.total ?? 0;
  const instanceTotal = instances?.total ?? 0;

  const used = classicTotal + instanceTotal;
  const full = used >= server.featureLimits.databases;

  const hostsResource = useResource({
    queryKey: queryKeys.server(server.uuid).databases.hosts(),
    queryFn: () => getDatabaseHosts(server.uuid),
    enabled: canReadClassic && !full,
    silent: true,
  });

  const templatesResource = useResource({
    queryKey: queryKeys.server(server.uuid).databases.instances.templates(),
    queryFn: () => getDatabaseInstanceTemplates(server.uuid),
    enabled: canCreateAgent && !full,
    silent: true,
  });

  const databaseHosts = hostsResource.data;
  const agentTemplates = templatesResource.data;

  const databasesFailed = databases === undefined && !!databasesQuery.error;
  const instancesFailed = instances === undefined && !!instancesQuery.error;
  const hostsFailed = databaseHosts === undefined && !!hostsResource.error;
  const templatesFailed = agentTemplates === undefined && !!templatesResource.error;

  const classicRelevant =
    canReadClassic && (databasesFailed || hostsFailed || classicTotal > 0 || (databaseHosts?.length ?? 0) > 0);
  const agentRelevant =
    canReadAgent && (instancesFailed || templatesFailed || instanceTotal > 0 || (agentTemplates?.length ?? 0) > 0);

  const settled =
    (!canReadClassic || databases !== undefined || databasesFailed) &&
    (!canReadAgent || instances !== undefined || instancesFailed) &&
    (!canReadClassic || full || databaseHosts !== undefined || hostsFailed) &&
    (!canCreateAgent || full || agentTemplates !== undefined || templatesFailed);

  const retry = () => {
    if (databasesFailed) databasesQuery.refetch();
    if (instancesFailed) instancesQuery.refetch();
    if (hostsFailed) hostsResource.refetch();
    if (templatesFailed) templatesResource.refetch();
  };

  return {
    canReadClassic,
    canReadAgent,
    classicTotal,
    instanceTotal,
    used,
    full,
    databaseHosts: databaseHosts ?? [],
    agentTemplates: agentTemplates ?? [],
    classicRelevant,
    agentRelevant,
    settled,
    usageFailed: databasesFailed || instancesFailed,
    hostsFailed,
    templatesFailed,
    retry,
  };
}
