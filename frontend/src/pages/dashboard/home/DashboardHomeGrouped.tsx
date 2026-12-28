import { faLayerGroup } from '@fortawesome/free-solid-svg-icons';
import { ComponentProps, memo, startTransition, useCallback, useMemo } from 'react';
import { z } from 'zod';
import { httpErrorToHuman } from '@/api/axios.ts';
import createServerGroup from '@/api/me/servers/groups/createServerGroup.ts';
import updateServerGroupsOrder from '@/api/me/servers/groups/updateServerGroupsOrder.ts';
import LimitButton from '@/elements/buttons/LimitButton.tsx';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import { DndBoard, DndSortableList, SortableItem } from '@/elements/dnd/DragAndDrop.tsx';
import EmptyState from '@/elements/feedback/EmptyState.tsx';
import ErrorState from '@/elements/feedback/ErrorState.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import NameFormModal from '@/elements/modals/NameFormModal.tsx';
import ServerGroupItem from '@/elements/servers/ServerGroupItem.tsx';
import ServerItem from '@/elements/servers/ServerItem.tsx';
import { serverPowerAction } from '@/lib/schemas/server/server.ts';
import { userServerGroupNameSchema, userServerGroupSchema } from '@/lib/schemas/user.ts';
import { useBulkPowerActions } from '@/plugins/server/useBulkPowerActions.ts';
import { useServerGroups } from '@/plugins/server/useServerGroups.ts';
import { SERVER_GROUPS_CONTAINER_ID, useServerGroupsDnd } from '@/plugins/server/useServerGroupsDnd.ts';
import { useServerSelection } from '@/plugins/server/useServerSelection.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useAccountLimit } from '@/plugins/useAccountLimit.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useUserStore } from '@/stores/user.ts';
import DashboardHomeTitle from './DashboardHomeTitle.tsx';
import ServerPowerActionBar from './ServerPowerActionBar.tsx';

const MemoizedServerGroupItem = memo(ServerGroupItem);
const MemoizedServerItem = memo(ServerItem);

export default function DashboardHomeGrouped() {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const toastAction = useToastAction();
  const setServerGroups = useUserStore((state) => state.setServerGroups);
  const addServerGroup = useUserStore((state) => state.addServerGroup);
  const modals = useModalState<'create'>();
  const selection = useServerSelection();
  const { handleBulkPowerAction, bulkActionLoading } = useBulkPowerActions();
  const { serverGroups, loading, error, reload } = useServerGroups();

  const limit = useAccountLimit({
    setting: 'maxServerGroupCount',
    total: serverGroups.length,
    itemKey: 'instanceGroup',
  });

  const onBulkAction = async (action: z.infer<typeof serverPowerAction>) => {
    await handleBulkPowerAction(selection.selected.keys(), action);
    selection.clear();
  };

  const doCreate = async (name: string) => {
    const serverGroup = await toastAction(createServerGroup({ name, serverOrder: [] }), {
      success: t('pages.account.home.tabs.groupedServers.page.modal.createServerGroup.toast.created', {}),
    });
    addServerGroup(serverGroup);
  };

  const sortedServerGroups = useMemo(() => [...serverGroups].sort((a, b) => a.order - b.order), [serverGroups]);
  const serverGroupUuids = useMemo(() => sortedServerGroups.map((g) => g.uuid), [sortedServerGroups]);

  const onGroupsReorder = useCallback(
    async (reordered: z.infer<typeof userServerGroupSchema>[]) => {
      const previousServerGroups = serverGroups;

      startTransition(() => {
        setServerGroups(reordered.map((g, i) => ({ ...g, order: i })));
      });

      await updateServerGroupsOrder(reordered.map((g) => g.uuid)).catch((err) => {
        addToast(httpErrorToHuman(err), 'error');
        setServerGroups(previousServerGroups);
      });
    },
    [addToast, serverGroups, setServerGroups],
  );

  const {
    collisionDetection,
    describeItem,
    activeServerGroup,
    activeServer,
    activeServerDndId,
    activeServerSourceUuid,
    blockedTarget,
    placement,
    pendingMove,
    ...dndHandlers
  } = useServerGroupsDnd({ onGroupsReorder });

  const createGroupButton = (
    <LimitButton limit={limit} onClick={() => modals.open('create')}>
      {t('pages.account.home.tabs.groupedServers.page.button.createGroup', {})}
    </LimitButton>
  );

  return (
    <AccountContentContainer
      title={t('pages.account.home.title', {})}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.home.containerGrouped}
    >
      <NameFormModal
        {...modals.bind('create')}
        title={t('pages.account.home.tabs.groupedServers.page.modal.createServerGroup.title', {})}
        submitLabel={t('common.button.create', {})}
        initialName=''
        schema={userServerGroupNameSchema}
        onSubmit={doCreate}
      />

      <DashboardHomeTitle>
        <ServerPowerActionBar
          selectedCount={selection.selected.size}
          onClear={selection.clear}
          onAction={onBulkAction}
          loading={bulkActionLoading}
        />

        {loading ? (
          <Spinner.Centered />
        ) : error ? (
          <ErrorState error={httpErrorToHuman(error)} onRetry={reload} />
        ) : serverGroups.length === 0 ? (
          <EmptyState
            icon={faLayerGroup}
            title={t('pages.account.home.tabs.groupedServers.page.empty.title', {})}
            description={t('pages.account.home.tabs.groupedServers.page.empty.description', {})}
          >
            {createGroupButton}
          </EmptyState>
        ) : (
          <DndBoard
            collisionDetection={collisionDetection}
            describeItem={describeItem}
            {...dndHandlers}
            renderOverlay={() =>
              activeServerGroup ? (
                <div style={{ cursor: 'grabbing', opacity: 0.95 }} className='shadow-xl rounded-lg'>
                  <MemoizedServerGroupItem
                    serverGroup={activeServerGroup}
                    dragHandleProps={{
                      style: { cursor: 'grabbing' },
                    }}
                    sKeyPressedRef={selection.sKeyPressedRef}
                  />
                </div>
              ) : activeServer ? (
                <div style={{ cursor: 'grabbing' }} className='shadow-xl rounded-xl'>
                  <MemoizedServerItem
                    server={activeServer}
                    showContextMenu
                    showForeignServerBadge
                    isSelected={selection.selected.has(activeServer)}
                    onGroupRemove={() => null}
                  />
                </div>
              ) : null
            }
          >
            <DndSortableList id={SERVER_GROUPS_CONTAINER_ID} items={serverGroupUuids}>
              <div className='flex flex-col gap-3'>
                {sortedServerGroups.map((serverGroup) => {
                  const isPlacementTarget = placement?.groupUuid === serverGroup.uuid;

                  return (
                    <SortableItem
                      key={serverGroup.uuid}
                      id={serverGroup.uuid}
                      renderItem={({ dragHandleProps }) => (
                        <MemoizedServerGroupItem
                          serverGroup={serverGroup}
                          dragHandleProps={dragHandleProps as unknown as ComponentProps<'button'>}
                          selectedServers={selection.selected}
                          onServerSelectionChange={selection.toggle}
                          onServersSelectionChange={selection.toggleMany}
                          onServerClick={selection.handleClick}
                          sKeyPressedRef={selection.sKeyPressedRef}
                          isDropTarget={blockedTarget?.groupUuid === serverGroup.uuid || isPlacementTarget}
                          dropBlockedReason={
                            blockedTarget?.groupUuid === serverGroup.uuid ? blockedTarget.reason : null
                          }
                          adoptedServer={isPlacementTarget ? activeServer : null}
                          adoptedDndId={isPlacementTarget ? activeServerDndId : null}
                          adoptedIndex={isPlacementTarget ? placement.index : null}
                          hiddenDndId={
                            placement && activeServerSourceUuid === serverGroup.uuid ? activeServerDndId : null
                          }
                          pendingServer={pendingMove?.groupUuid === serverGroup.uuid ? pendingMove.server : null}
                        />
                      )}
                    />
                  );
                })}
              </div>
            </DndSortableList>
          </DndBoard>
        )}

        {serverGroups.length > 0 && <div className='flex justify-center mt-4'>{createGroupButton}</div>}
      </DashboardHomeTitle>
    </AccountContentContainer>
  );
}
