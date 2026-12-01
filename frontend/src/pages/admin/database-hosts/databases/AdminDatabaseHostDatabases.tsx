import { z } from 'zod';
import getDatabaseHostDatabases from '@/api/admin/database-hosts/getDatabaseHostDatabases.ts';
import AdminSubContentContainer from '@/elements/containers/AdminSubContentContainer.tsx';
import Table from '@/elements/data-display/Table.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { adminDatabaseHostSchema } from '@/lib/schemas/admin/databaseHosts.ts';
import { databaseHostDatabaseTableColumns } from '@/lib/tableColumns.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import DatabaseRow from './DatabaseRow.tsx';

export default function AdminDatabaseHostDatabases({
  databaseHost,
}: {
  databaseHost: z.infer<typeof adminDatabaseHostSchema>;
}) {
  const { t } = useTranslations();
  const {
    data: databaseHostDatabases,
    tableProps,
    searchProps,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.admin.databaseHosts.databases(databaseHost.uuid),
    fetcher: (page, search, perPage) => getDatabaseHostDatabases(databaseHost.uuid, page, search, perPage),
  });

  return (
    <AdminSubContentContainer
      title={t('pages.admin.databaseHosts.tabs.databases.page.title', {})}
      titleOrder={2}
      {...searchProps}
      registry={window.extensionContext.extensionRegistry.pages.admin.databaseHosts.view.databases.subContainer}
      registryProps={{ databaseHost }}
    >
      <Table columns={databaseHostDatabaseTableColumns()} {...tableProps}>
        {databaseHostDatabases?.data.map((database) => (
          <DatabaseRow key={database.uuid} databaseHost={databaseHost} database={database} />
        ))}
      </Table>
    </AdminSubContentContainer>
  );
}
