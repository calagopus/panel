import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import { z } from 'zod';
import getLocationDatabaseAgentHosts from '@/api/admin/locations/database-agent-hosts/getLocationDatabaseAgentHosts.ts';
import Button from '@/elements/buttons/Button.tsx';
import { AdminCan } from '@/elements/Can.tsx';
import AdminSubContentContainer from '@/elements/containers/AdminSubContentContainer.tsx';
import Table from '@/elements/data-display/Table.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { adminLocationSchema } from '@/lib/schemas/admin/locations.ts';
import { locationDatabaseAgentHostTableColumns } from '@/lib/tableColumns.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import LocationDatabaseAgentHostRow from './LocationDatabaseAgentHostRow.tsx';
import LocationDatabaseAgentHostCreateModal from './modals/LocationDatabaseAgentHostCreateModal.tsx';

export default function AdminLocationDatabaseAgentHosts({
  location,
}: {
  location: z.infer<typeof adminLocationSchema>;
}) {
  const { t } = useTranslations();
  const [openModal, setOpenModal] = useState<'create' | null>(null);
  const canRead = useAdminCan('database-agent-hosts.read');

  const {
    data: locationDatabaseAgentHosts,
    tableProps,
    searchProps,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.admin.locations.databaseAgentHosts(location.uuid),
    fetcher: (page, search, perPage) => getLocationDatabaseAgentHosts(location.uuid, page, search, perPage),
  });

  return (
    <AdminSubContentContainer
      title={t('pages.admin.locations.tabs.databaseAgentHosts.page.title', {})}
      titleOrder={2}
      {...searchProps}
      registry={window.extensionContext.extensionRegistry.pages.admin.locations.view.databaseAgentHosts.subContainer}
      registryProps={{ location }}
      contentRight={
        <AdminCan action='locations.database-agent-hosts'>
          <ConditionalTooltip
            enabled={!canRead}
            label={t('pages.admin.locations.tabs.databaseAgentHosts.page.tooltip.noReadPermission', {})}
          >
            <Button
              onClick={() => setOpenModal('create')}
              color='blue'
              disabled={!canRead}
              leftSection={<FontAwesomeIcon icon={faPlus} />}
            >
              {t('common.button.add', {})}
            </Button>
          </ConditionalTooltip>
        </AdminCan>
      }
    >
      <AdminCan action={['locations.database-agent-hosts', 'database-agent-hosts.read']}>
        <LocationDatabaseAgentHostCreateModal
          location={location}
          opened={openModal === 'create'}
          onClose={() => setOpenModal(null)}
        />
      </AdminCan>

      <Table columns={locationDatabaseAgentHostTableColumns()} {...tableProps}>
        {locationDatabaseAgentHosts?.data.map((host) => (
          <LocationDatabaseAgentHostRow
            key={host.databaseAgentHost.uuid}
            location={location}
            databaseAgentHost={host}
          />
        ))}
      </Table>
    </AdminSubContentContainer>
  );
}
