import getUserActivity from '@/api/me/getUserActivity.ts';
import ActivityRow from '@/elements/activity/ActivityRow.tsx';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import Table from '@/elements/data-display/Table.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { activityColumns } from '@/lib/tableColumns.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function DashboardActivity() {
  const { user } = useAuth();
  const { t } = useTranslations();

  const {
    data: activities,
    tableProps,
    searchProps,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.user.activity.all(),
    fetcher: getUserActivity,
  });

  return (
    <AccountContentContainer
      title={t('pages.account.activity.title', {})}
      {...searchProps}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.activity.container}
    >
      <Table columns={activityColumns()} {...tableProps}>
        {activities?.data.map((activity, index) => (
          <ActivityRow
            key={`${activity.created.toISOString()}-${index}`}
            activity={activity}
            accountScoped
            showAvatar
            avatar={activity.impersonator ?? user}
          />
        ))}
      </Table>
    </AccountContentContainer>
  );
}
