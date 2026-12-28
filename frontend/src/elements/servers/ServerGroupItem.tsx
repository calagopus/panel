import { rectSortingStrategy } from '@dnd-kit/sortable';
import { faCircleExclamation } from '@fortawesome/free-solid-svg-icons';
import classNames from 'classnames';
import { ComponentProps, memo, MouseEvent, RefObject, useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import { getEmptyPaginationSet, httpErrorToHuman } from '@/api/axios.ts';
import deleteServerGroup from '@/api/me/servers/groups/deleteServerGroup.ts';
import getServerGroupServers from '@/api/me/servers/groups/getServerGroupServers.ts';
import updateServerGroup from '@/api/me/servers/groups/updateServerGroup.ts';
import Card from '@/elements/data-display/Card.tsx';
import { Pagination } from '@/elements/data-display/Table.tsx';
import { DndSortableList, SortableItem } from '@/elements/dnd/DragAndDrop.tsx';
import BlockedOverlay from '@/elements/feedback/BlockedOverlay.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import Collapse from '@/elements/layout/Collapse.tsx';
import Divider from '@/elements/layout/Divider.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import NameFormModal from '@/elements/modals/NameFormModal.tsx';
import Text from '@/elements/typography/Text.tsx';
import { ObjectSet } from '@/lib/objectSet.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { serverPowerAction, serverSchema } from '@/lib/schemas/server/server.ts';
import { userServerGroupNameSchema, userServerGroupSchema } from '@/lib/schemas/user.ts';
import { useUserSettingMapEntry } from '@/lib/userSettings.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useBulkPowerActions } from '@/plugins/server/useBulkPowerActions.ts';
import {
  MAX_SERVERS_PER_GROUP,
  SERVER_GROUPS_EXPANDED_KEY,
  ServerGroupDropBlockReason,
  serverDndId,
} from '@/plugins/server/useServerGroupsDnd.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useUserStore } from '@/stores/user.ts';
import GroupAddServerModal from './modals/GroupAddServerModal.tsx';
import ServerGroupHeader from './ServerGroupHeader.tsx';
import ServerItem from './ServerItem.tsx';

type Server = z.infer<typeof serverSchema>;

const expandedSchema = z.boolean();

const MemoizedServerItem = memo(ServerItem);

const isPowerBlocked = (server: Server) =>
  !!server.status || server.isSuspended || server.isTransferring || server.nodeMaintenanceEnabled;

function ServerGroupServerRow({
  server,
  to,
  isSelected,
  onServerSelectionChange,
  onServerClick,
  sKeyPressedRef,
  onRemoveRequested,
}: {
  server: Server;
  to?: string;
  isSelected?: boolean;
  onServerSelectionChange?: (server: Server, selected: boolean) => void;
  onServerClick?: (server: Server, event: MouseEvent) => void;
  sKeyPressedRef: RefObject<boolean>;
  onRemoveRequested: (server: Server) => void;
}) {
  const handleSelectionChange = useCallback(
    (selected: boolean) => onServerSelectionChange?.(server, selected),
    [onServerSelectionChange, server],
  );
  const handleClick = useCallback((event: MouseEvent) => onServerClick?.(server, event), [onServerClick, server]);
  const handleGroupRemove = useCallback(() => onRemoveRequested(server), [onRemoveRequested, server]);

  return (
    <MemoizedServerItem
      server={server}
      to={to}
      showContextMenu
      isSelected={isSelected}
      onSelectionChange={onServerSelectionChange ? handleSelectionChange : undefined}
      showForeignServerBadge
      onClick={onServerClick ? handleClick : undefined}
      onGroupRemove={handleGroupRemove}
      sKeyPressedRef={sKeyPressedRef}
    />
  );
}

export default function ServerGroupItem({
  serverGroup,
  dragHandleProps,
  selectedServers,
  onServerSelectionChange,
  onServersSelectionChange,
  onServerClick,
  sKeyPressedRef,
  getServerTo,
  isDropTarget = false,
  dropBlockedReason = null,
  adoptedServer = null,
  adoptedDndId = null,
  adoptedIndex = null,
  hiddenDndId = null,
  pendingServer = null,
}: {
  serverGroup: z.infer<typeof userServerGroupSchema>;
  dragHandleProps?: ComponentProps<'button'>;
  selectedServers?: ObjectSet<Server, 'uuid'>;
  onServerSelectionChange?: (server: Server, selected: boolean) => void;
  onServersSelectionChange?: (servers: Server[], selected: boolean) => void;
  onServerClick?: (server: Server, event: MouseEvent) => void;
  sKeyPressedRef: RefObject<boolean>;
  getServerTo?: (server: Server) => string;
  isDropTarget?: boolean;
  dropBlockedReason?: ServerGroupDropBlockReason | null;
  adoptedServer?: Server | null;
  adoptedDndId?: string | null;
  adoptedIndex?: number | null;
  hiddenDndId?: string | null;
  pendingServer?: Server | null;
}) {
  const { t, tItem } = useTranslations();
  const navigate = useNavigate();
  const toastAction = useToastAction();
  const { addToast } = useToast();
  const updateStateServerGroup = useUserStore((state) => state.updateServerGroup);
  const removeServerGroup = useUserStore((state) => state.removeServerGroup);
  const modals = useModalState<'edit' | 'delete' | 'add-server' | 'remove-server'>();

  const [isExpanded, setIsExpanded] = useUserSettingMapEntry(
    SERVER_GROUPS_EXPANDED_KEY,
    serverGroup.uuid,
    expandedSchema,
    true,
  );
  const [servers, setServers] = useState(getEmptyPaginationSet<Server>());
  const [serverToRemove, setServerToRemove] = useState<Server | null>(null);
  const [resolvingPowerTargets, setResolvingPowerTargets] = useState(false);

  const { handleBulkPowerAction, bulkActionLoading: groupActionLoading } = useBulkPowerActions();

  const { loading, error, search, debouncedSearch, setSearch, setPage, refetch } = useSearchablePaginatedTable({
    queryKey: [...queryKeys.user.servers.all(), serverGroup.uuid],
    fetcher: (page, search) => getServerGroupServers(serverGroup.uuid, page, search),
    setStoreData: setServers,
    modifyParams: false,
  });

  const doDelete = async () => {
    await toastAction(deleteServerGroup(serverGroup.uuid), {
      success: t('pages.account.home.tabs.groupedServers.page.modal.deleteServerGroup.toast.deleted', {}),
    });
    modals.close();
    removeServerGroup(serverGroup);
  };

  const doRename = async (name: string) => {
    await toastAction(updateServerGroup(serverGroup.uuid, { name }), {
      success: t('pages.account.home.tabs.groupedServers.page.modal.editServerGroup.toast.updated', {}),
    });
    updateStateServerGroup(serverGroup.uuid, { name });
  };

  const handleGroupPowerAction = async (action: z.infer<typeof serverPowerAction>) => {
    let blocked: Set<string>;
    setResolvingPowerTargets(true);
    try {
      const { data } = await getServerGroupServers(serverGroup.uuid, 1, undefined, MAX_SERVERS_PER_GROUP);
      blocked = new Set(data.filter(isPowerBlocked).map((s) => s.uuid));
    } catch (error) {
      addToast(httpErrorToHuman(error), 'error');
      return;
    } finally {
      setResolvingPowerTargets(false);
    }

    await handleBulkPowerAction(
      serverGroup.serverOrder.filter((uuid) => !blocked.has(uuid)),
      action,
    );
  };

  const doRemoveServer = async () => {
    if (!serverToRemove) return;

    // optimistic: drop it from the group right away and restore on failure
    const previousServers = servers;
    const serverOrder = serverGroup.serverOrder.filter((uuid) => uuid !== serverToRemove.uuid);
    updateStateServerGroup(serverGroup.uuid, { serverOrder });
    setServers((prev) => ({
      ...prev,
      total: Math.max(0, prev.total - 1),
      data: prev.data.filter((s) => s.uuid !== serverToRemove.uuid),
    }));

    try {
      await toastAction(updateServerGroup(serverGroup.uuid, { serverOrder }), {
        success: t('pages.account.home.tabs.groupedServers.page.modal.removeServerFromGroup.toast.removed', {}),
      });
      modals.close();
      refetch();
    } catch (error) {
      updateStateServerGroup(serverGroup.uuid, { serverOrder: serverGroup.serverOrder });
      setServers(previousServers);
      throw error;
    }
  };

  const orderedServers = useMemo(() => {
    const positions = new Map(serverGroup.serverOrder.map((uuid, i) => [uuid, i]));
    const data =
      pendingServer && !servers.data.some((s) => s.uuid === pendingServer.uuid)
        ? [...servers.data, pendingServer]
        : servers.data;

    return data
      .filter((s) => positions.has(s.uuid))
      .sort((a, b) => (positions.get(a.uuid) ?? 0) - (positions.get(b.uuid) ?? 0));
  }, [servers.data, serverGroup.serverOrder, pendingServer]);

  const selectedPageCount = orderedServers.filter((server) => selectedServers?.has(server)).length;
  const allSelected = orderedServers.length > 0 && selectedPageCount === orderedServers.length;

  const dndServers = useMemo(() => {
    const items = orderedServers
      .map((server) => ({ server, dndId: serverDndId(serverGroup.uuid, server.uuid) }))
      .filter((item) => item.dndId !== hiddenDndId);

    if (!adoptedServer || !adoptedDndId) return items;

    const at = Math.min(Math.max(adoptedIndex ?? items.length, 0), items.length);

    return [...items.slice(0, at), { server: adoptedServer, dndId: adoptedDndId }, ...items.slice(at)];
  }, [orderedServers, serverGroup.uuid, hiddenDndId, adoptedServer, adoptedDndId, adoptedIndex]);

  const serverDndIds = useMemo(() => dndServers.map((item) => item.dndId), [dndServers]);

  const openModal = modals.open;
  const handleRemoveRequested = useCallback(
    (server: Server) => {
      setServerToRemove(server);
      openModal('remove-server');
    },
    [openModal],
  );

  return (
    <>
      <GroupAddServerModal serverGroup={serverGroup} {...modals.bind('add-server')} onServerAdded={refetch} />
      <NameFormModal
        {...modals.bind('edit')}
        title={t('pages.account.home.tabs.groupedServers.page.modal.editServerGroup.title', {})}
        submitLabel={t('common.button.save', {})}
        initialName={serverGroup.name}
        schema={userServerGroupNameSchema}
        onSubmit={doRename}
      />
      <ConfirmationModal
        {...modals.bind('delete')}
        title={t('pages.account.home.tabs.groupedServers.page.modal.deleteServerGroup.title', {})}
        confirm={t('common.button.delete', {})}
        onConfirmed={doDelete}
      >
        {t('common.modal.deleteFromAccount.content', { name: serverGroup.name }).md()}
      </ConfirmationModal>
      <ConfirmationModal
        {...modals.bind('remove-server')}
        title={t('pages.account.home.tabs.groupedServers.page.modal.removeServerFromGroup.title', {})}
        confirm={t('common.button.remove', {})}
        onConfirmed={doRemoveServer}
      >
        {t('common.modal.removeFrom.content', {
          name: serverToRemove?.name ?? '',
          parent: serverGroup.name,
        }).md()}
      </ConfirmationModal>

      <Card
        key={serverGroup.uuid}
        p={0}
        className={classNames(
          'overflow-hidden rounded-xl! transition-shadow duration-150',
          isDropTarget && !dropBlockedReason && 'ring-2 ring-(--mantine-color-blue-filled)',
        )}
      >
        <BlockedOverlay
          visible={isDropTarget && dropBlockedReason === 'alreadyInGroup'}
          icon={faCircleExclamation}
          title={t('pages.account.home.tabs.groupedServers.page.drag.blocked.alreadyInGroup.title', {})}
          description={t('pages.account.home.tabs.groupedServers.page.drag.blocked.alreadyInGroup.description', {
            group: serverGroup.name,
          })}
        />
        <BlockedOverlay
          visible={isDropTarget && dropBlockedReason === 'groupFull'}
          icon={faCircleExclamation}
          title={t('pages.account.home.tabs.groupedServers.page.drag.blocked.groupFull.title', {})}
          description={t('pages.account.home.tabs.groupedServers.page.drag.blocked.groupFull.description', {
            items: tItem('instance', MAX_SERVERS_PER_GROUP),
          })}
        />

        <ServerGroupHeader
          serverGroup={serverGroup}
          dragHandleProps={dragHandleProps}
          isExpanded={isExpanded}
          onToggleExpanded={() => setIsExpanded(!isExpanded)}
          serverCount={servers.total}
          countLoading={loading && servers.data.length === 0}
          search={search}
          onSearchChange={setSearch}
          onSearchKeyDown={(e) => {
            // Enter jumps straight to the first match
            const firstServer = orderedServers[0];
            if (e.key === 'Enter' && isExpanded && firstServer && !loading && search === debouncedSearch) {
              e.preventDefault();
              navigate(getServerTo?.(firstServer) ?? `/server/${firstServer.uuidShort}`);
            }
          }}
          selectAll={
            onServersSelectionChange && isExpanded
              ? {
                  checked: allSelected,
                  indeterminate: selectedPageCount > 0 && !allSelected,
                  disabled: loading || orderedServers.length === 0,
                  onChange: (checked) => onServersSelectionChange(orderedServers, checked),
                }
              : undefined
          }
          powerActionLoading={resolvingPowerTargets || groupActionLoading !== null}
          onPowerAction={handleGroupPowerAction}
          onAddServer={() => modals.open('add-server')}
          onEdit={() => modals.open('edit')}
          onDelete={() => modals.open('delete')}
        />

        <Collapse expanded={isExpanded}>
          <div className='p-3'>
            {loading && servers.data.length === 0 ? (
              <Spinner.Centered />
            ) : dndServers.length === 0 ? (
              <Text size='sm' c='dimmed' ta='center' py='md'>
                {t('pages.account.home.emptyGroup', {})}
              </Text>
            ) : (
              <DndSortableList id={serverGroup.uuid} items={serverDndIds} strategy={rectSortingStrategy}>
                <div className='gap-3 grid md:grid-cols-2 auto-rows-[minmax(8.5rem,auto)]'>
                  {dndServers.map(({ server, dndId }) => (
                    <SortableItem key={dndId} id={dndId} data={{ server }}>
                      <ServerGroupServerRow
                        server={server}
                        to={getServerTo?.(server)}
                        isSelected={selectedServers?.has(server)}
                        onServerSelectionChange={onServerSelectionChange}
                        onServerClick={onServerClick}
                        sKeyPressedRef={sKeyPressedRef}
                        onRemoveRequested={handleRemoveRequested}
                      />
                    </SortableItem>
                  ))}
                </div>
              </DndSortableList>
            )}

            {servers.total > servers.perPage && (
              <>
                <Divider my='md' />
                <Pagination data={servers} error={error} onPageSelect={setPage} />
              </>
            )}
          </div>
        </Collapse>
      </Card>
    </>
  );
}
