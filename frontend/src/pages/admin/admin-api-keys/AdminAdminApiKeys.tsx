import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import getAdminApiKeys from '@/api/admin/admin-api-keys/getAdminApiKeys.ts';
import Button from '@/elements/buttons/Button.tsx';
import { AdminCan } from '@/elements/Can.tsx';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import Table from '@/elements/data-display/Table.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { adminApiKeyTableColumns } from '@/lib/tableColumns.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import AdminApiKeyRow from './AdminApiKeyRow.tsx';
import AdminApiKeyCreateOrUpdateModal from './modals/AdminApiKeyCreateOrUpdateModal.tsx';

export default function AdminAdminApiKeys() {
  const { t } = useTranslations();
  const modals = useModalState<'create'>();

  const {
    data: adminApiKeys,
    tableProps,
    searchProps,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.admin.adminApiKeys.all(),
    fetcher: getAdminApiKeys,
  });

  return (
    <AdminContentContainer
      title={t('pages.admin.adminApiKeys.title', {})}
      registry={window.extensionContext.extensionRegistry.pages.admin.adminApiKeys.container}
      {...searchProps}
      contentRight={
        <AdminCan action='admin-api-keys.create'>
          <Button onClick={() => modals.open('create')} color='blue' leftSection={<FontAwesomeIcon icon={faPlus} />}>
            {t('common.button.create', {})}
          </Button>
        </AdminCan>
      }
    >
      <AdminApiKeyCreateOrUpdateModal {...modals.bind('create')} />

      <Table columns={adminApiKeyTableColumns()} {...tableProps}>
        {adminApiKeys?.data.map((adminApiKey) => (
          <AdminApiKeyRow key={adminApiKey.uuid} adminApiKey={adminApiKey} />
        ))}
      </Table>
    </AdminContentContainer>
  );
}
