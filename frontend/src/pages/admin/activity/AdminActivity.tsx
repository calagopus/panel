import { faX } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import getAdminActivity from '@/api/admin/getAdminActivity.ts';
import ActivityRow from '@/elements/activity/ActivityRow.tsx';
import ClearUserFilterButton from '@/elements/activity/ClearUserFilterButton.tsx';
import Button from '@/elements/buttons/Button.tsx';
import AdminContentContainer from '@/elements/containers/AdminContentContainer.tsx';
import Table from '@/elements/data-display/Table.tsx';
import Group from '@/elements/layout/Group.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { activityColumns } from '@/lib/tableColumns.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useAdminApiKeyFilter, useUserFilter } from '@/plugins/useUserFilter.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function AdminActivity() {
  const { t } = useTranslations();
  const { filterUserUuid, setFilterUserUuid } = useUserFilter();
  const { filterAdminApiKeyUuid, setFilterAdminApiKeyUuid } = useAdminApiKeyFilter();

  const {
    data: activities,
    tableProps,
    searchProps,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.admin.activity.all(filterUserUuid, filterAdminApiKeyUuid),
    deps: [filterUserUuid, filterAdminApiKeyUuid],
    fetcher: (page, search, perPage) => getAdminActivity(filterUserUuid, filterAdminApiKeyUuid, page, search, perPage),
  });

  return (
    <AdminContentContainer
      title={t('pages.admin.activity.title', {})}
      {...searchProps}
      contentRight={
        filterUserUuid || filterAdminApiKeyUuid ? (
          <Group>
            {filterUserUuid && <ClearUserFilterButton onClick={() => setFilterUserUuid(null)} />}
            {filterAdminApiKeyUuid && (
              <Button
                onClick={() => setFilterAdminApiKeyUuid(null)}
                color='gray'
                leftSection={<FontAwesomeIcon icon={faX} />}
              >
                {t('pages.admin.activity.button.clearAdminApiKeyFilter', {})}
              </Button>
            )}
          </Group>
        ) : null
      }
      registry={window.extensionContext.extensionRegistry.pages.admin.activity.container}
    >
      <Table columns={activityColumns()} {...tableProps}>
        {activities?.data.map((activity, index) => (
          <ActivityRow
            key={`${activity.created.toISOString()}-${index}`}
            activity={activity}
            showAvatar
            avatar={activity.user}
            linkActor
          />
        ))}
      </Table>
    </AdminContentContainer>
  );
}
