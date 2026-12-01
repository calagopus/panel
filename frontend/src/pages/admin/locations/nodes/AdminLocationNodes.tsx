import { z } from 'zod';
import getLocationNodes from '@/api/admin/locations/nodes/getLocationNodes.ts';
import AdminSubContentContainer from '@/elements/containers/AdminSubContentContainer.tsx';
import Table from '@/elements/data-display/Table.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { adminLocationSchema } from '@/lib/schemas/admin/locations.ts';
import { nodeTableColumns } from '@/lib/tableColumns.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import NodeRow from '../../nodes/NodeRow.tsx';

export default function AdminLocationNodes({ location }: { location: z.infer<typeof adminLocationSchema> }) {
  const { t } = useTranslations();
  const {
    data: locationNodes,
    tableProps,
    searchProps,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.admin.locations.nodes(location.uuid),
    fetcher: (page, search, perPage) => getLocationNodes(location.uuid, page, search, perPage),
  });

  return (
    <AdminSubContentContainer
      title={t('pages.admin.locations.tabs.nodes.page.title', {})}
      titleOrder={2}
      {...searchProps}
      registry={window.extensionContext.extensionRegistry.pages.admin.locations.view.nodes.subContainer}
      registryProps={{ location }}
    >
      <Table columns={nodeTableColumns()} {...tableProps}>
        {locationNodes?.data.map((node) => (
          <NodeRow key={node.uuid} node={node} />
        ))}
      </Table>
    </AdminSubContentContainer>
  );
}
