import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import { z } from 'zod';
import getLocationDatabaseHosts from '@/api/admin/locations/database-hosts/getLocationDatabaseHosts.ts';
import Button from '@/elements/buttons/Button.tsx';
import { AdminCan } from '@/elements/Can.tsx';
import AdminSubContentContainer from '@/elements/containers/AdminSubContentContainer.tsx';
import Table from '@/elements/data-display/Table.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { adminLocationSchema } from '@/lib/schemas/admin/locations.ts';
import { locationDatabaseHostTableColumns } from '@/lib/tableColumns.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import LocationDatabaseHostRow from './LocationDatabaseHostRow.tsx';
import LocationDatabaseHostCreateModal from './modals/LocationDatabaseHostCreateModal.tsx';

export default function AdminLocationDatabaseHosts({ location }: { location: z.infer<typeof adminLocationSchema> }) {
  const { t } = useTranslations();
  const [openModal, setOpenModal] = useState<'create' | null>(null);
  const canRead = useAdminCan('database-hosts.read');

  const {
    data: locationDatabaseHosts,
    tableProps,
    searchProps,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.admin.locations.databaseHosts(location.uuid),
    fetcher: (page, search, perPage) => getLocationDatabaseHosts(location.uuid, page, search, perPage),
  });

  return (
    <AdminSubContentContainer
      title={t('pages.admin.locations.tabs.databaseHosts.page.title', {})}
      titleOrder={2}
      {...searchProps}
      registry={window.extensionContext.extensionRegistry.pages.admin.locations.view.databaseHosts.subContainer}
      registryProps={{ location }}
      contentRight={
        <AdminCan action='locations.database-hosts'>
          <ConditionalTooltip
            enabled={!canRead}
            label={t('pages.admin.locations.tabs.databaseHosts.page.tooltip.noReadPermission', {})}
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
      <AdminCan action={['locations.database-hosts', 'database-hosts.read']}>
        <LocationDatabaseHostCreateModal
          location={location}
          opened={openModal === 'create'}
          onClose={() => setOpenModal(null)}
        />
      </AdminCan>

      <Table columns={locationDatabaseHostTableColumns()} {...tableProps}>
        {locationDatabaseHosts?.data.map((databaseHost) => (
          <LocationDatabaseHostRow
            key={databaseHost.databaseHost.uuid}
            location={location}
            databaseHost={databaseHost}
          />
        ))}
      </Table>
    </AdminSubContentContainer>
  );
}
