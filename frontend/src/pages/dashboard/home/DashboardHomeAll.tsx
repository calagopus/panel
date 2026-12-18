import { faServer } from '@fortawesome/free-solid-svg-icons';
import classNames from 'classnames';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import getServers from '@/api/server/getServers.ts';
import { AdminCan } from '@/elements/Can.tsx';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import { NoItems, Pagination } from '@/elements/data-display/Table.tsx';
import EmptyState from '@/elements/feedback/EmptyState.tsx';
import ErrorState from '@/elements/feedback/ErrorState.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import Checkbox from '@/elements/input/Checkbox.tsx';
import Switch from '@/elements/input/Switch.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Divider from '@/elements/layout/Divider.tsx';
import Group from '@/elements/layout/Group.tsx';
import ServerItem from '@/elements/servers/ServerItem.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { serverPowerAction, serverSchema } from '@/lib/schemas/server/server.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useBulkPowerActions } from '@/plugins/server/useBulkPowerActions.ts';
import { useServerGroups } from '@/plugins/server/useServerGroups.ts';
import { useServerListShowOthers } from '@/plugins/server/useServerListShowOthers.ts';
import { useServerSelection } from '@/plugins/server/useServerSelection.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import DashboardHomeTitle from './DashboardHomeTitle.tsx';
import ServerPowerActionBar from './ServerPowerActionBar.tsx';

function ServerListPagination({
  servers,
  onPageSelect,
  position,
}: {
  servers: Pagination<z.infer<typeof serverSchema>> | undefined;
  onPageSelect: (page: number) => void;
  position: 'top' | 'bottom';
}) {
  if (!servers || servers.total <= servers.perPage) return null;

  return (
    <>
      {position === 'bottom' && <Divider my='md' />}
      <Pagination data={servers} onPageSelect={onPageSelect} />
      {position === 'top' && <Divider my='md' />}
    </>
  );
}

export default function DashboardHomeAll() {
  const { t } = useTranslations();
  const navigate = useNavigate();
  const [serverListShowOthers, setServerListShowOthers] = useServerListShowOthers();
  const { handleBulkPowerAction, bulkActionLoading } = useBulkPowerActions();

  useServerGroups();

  const {
    data: servers,
    loading,
    error,
    refetch,
    search,
    debouncedSearch,
    setSearch,
    setPage,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.user.servers.all(),
    fetcher: (page, search) => getServers(page, search, serverListShowOthers),
    deps: [serverListShowOthers],
  });

  const selection = useServerSelection(servers?.data);
  const pageServers = servers?.data ?? [];
  const selectedPageCount = pageServers.filter((server) => selection.selected.has(server)).length;
  const allSelected = selectedPageCount > 0 && selectedPageCount === pageServers.length;

  const onBulkAction = async (action: z.infer<typeof serverPowerAction>) => {
    await handleBulkPowerAction(selection.selected.keys(), action);
    selection.clear();
  };

  return (
    <AccountContentContainer
      title={t('pages.account.home.title', {})}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.home.containerAll}
    >
      <DashboardHomeTitle>
        <Group mb='md' justify='space-between'>
          <Group wrap='nowrap' className='w-full md:w-auto'>
            <Checkbox
              aria-label={t('common.button.selectAll', {})}
              title={t('common.button.selectAll', {})}
              className='shrink-0'
              checked={allSelected}
              indeterminate={selectedPageCount > 0 && !allSelected}
              disabled={loading || pageServers.length === 0}
              onChange={(e) => selection.toggleMany(pageServers, e.currentTarget.checked)}
            />
            <TextInput
              placeholder={t('common.input.search', {})}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                const firstServer = pageServers[0];
                if (e.key === 'Enter' && firstServer && !loading && search === debouncedSearch) {
                  e.preventDefault();
                  navigate(`/server/${firstServer.uuidShort}`);
                }
              }}
              className='flex-1 min-w-0 md:w-62.5'
            />
          </Group>
          <AdminCan action='servers.read'>
            <Switch
              label={t('pages.account.home.tabs.allServers.page.input.showOtherUsersServers', {})}
              checked={serverListShowOthers}
              onChange={(e) => {
                setPage(1);
                setServerListShowOthers(e.currentTarget.checked);
              }}
            />
          </AdminCan>
        </Group>

        <ServerListPagination servers={servers} onPageSelect={setPage} position='top' />

        {loading && !servers ? (
          <Spinner.Centered />
        ) : error && !servers ? (
          <ErrorState error={error} onRetry={refetch} />
        ) : servers?.total === 0 ? (
          debouncedSearch ? (
            <NoItems />
          ) : (
            <EmptyState
              icon={faServer}
              title={t('pages.account.home.empty.title', {})}
              description={t('pages.account.home.empty.description', {})}
            />
          )
        ) : (
          <div
            className={classNames(
              'gap-4 grid md:grid-cols-2',
              loading && 'opacity-50 pointer-events-none transition-opacity',
            )}
          >
            {pageServers.map((server) => (
              <ServerItem
                key={server.uuid}
                server={server}
                showContextMenu
                showGroupAddButton
                showForeignServerBadge
                isSelected={selection.selected.has(server.uuid)}
                onSelectionChange={(selected) => selection.toggle(server, selected)}
                onClick={(e) => selection.handleClick(server, e)}
                sKeyPressedRef={selection.sKeyPressedRef}
              />
            ))}
          </div>
        )}

        <ServerPowerActionBar
          selectedCount={selection.selected.size}
          onClear={selection.clear}
          onAction={onBulkAction}
          loading={bulkActionLoading}
        />

        <ServerListPagination servers={servers} onPageSelect={setPage} position='bottom' />
      </DashboardHomeTitle>
    </AccountContentContainer>
  );
}
