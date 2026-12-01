import { z } from 'zod';
import getMountServers from '@/api/admin/mounts/servers/getMountServers.ts';
import AdminSubContentContainer from '@/elements/containers/AdminSubContentContainer.tsx';
import Table from '@/elements/data-display/Table.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { adminMountSchema } from '@/lib/schemas/admin/mounts.ts';
import { serverTableColumns } from '@/lib/tableColumns.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import ServerRow from '../../servers/ServerRow.tsx';

export default function AdminMountServers({ mount }: { mount: z.infer<typeof adminMountSchema> }) {
  const { t } = useTranslations();
  const {
    data: mountServers,
    tableProps,
    searchProps,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.admin.mountAssignments.serversByMount(mount.uuid),
    fetcher: (page, search, perPage) => getMountServers(mount.uuid, page, search, perPage),
    backgroundRefetch: true,
  });

  return (
    <AdminSubContentContainer
      title={t('pages.admin.mounts.tabs.servers.page.title', {})}
      titleOrder={2}
      {...searchProps}
      registry={window.extensionContext.extensionRegistry.pages.admin.mounts.view.servers.subContainer}
      registryProps={{ mount }}
    >
      <Table columns={serverTableColumns()} {...tableProps}>
        {mountServers?.data.map((serverMount) => (
          <ServerRow key={serverMount.server.uuid} server={serverMount.server} />
        ))}
      </Table>
    </AdminSubContentContainer>
  );
}
