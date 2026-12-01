import { faLayerGroup, faServer } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ScrollArea, Stack, Tabs, Text } from '@mantine/core';
import { useCallback, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { getEmptyPaginationSet } from '@/api/axios.ts';
import getServers from '@/api/server/getServers.ts';
import { NoItems, Pagination } from '@/elements/data-display/Table.tsx';
import { DndBoard, DndSortableList, SortableItem } from '@/elements/dnd/DragAndDrop.tsx';
import EmptyState from '@/elements/feedback/EmptyState.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Divider from '@/elements/layout/Divider.tsx';
import { Modal } from '@/elements/modals/Modal.tsx';
import ServerGroupItem from '@/elements/servers/ServerGroupItem.tsx';
import ServerItem from '@/elements/servers/ServerItem.tsx';
import { resolveString } from '@/lib/lazy.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { serverSchema } from '@/lib/schemas/server/server.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useServerGroups } from '@/plugins/server/useServerGroups.ts';
import { SERVER_GROUPS_CONTAINER_ID, useServerGroupsDnd } from '@/plugins/server/useServerGroupsDnd.ts';
import { useStartOnGroupedServers } from '@/plugins/server/useStartOnGroupedServers.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import serverRoutes from '@/routers/routes/serverRoutes.ts';

const DUMMY_S_KEY_REF = { current: false } as React.RefObject<boolean>;

function AllServersView({ getServerTo }: { getServerTo: (server: z.infer<typeof serverSchema>) => string }) {
  const { t } = useTranslations();

  const navigate = useNavigate();

  const { data, loading, search, debouncedSearch, setSearch, setPage } = useSearchablePaginatedTable<
    Pagination<z.infer<typeof serverSchema>>
  >({
    queryKey: [...queryKeys.user.servers.all(), 'selector'],
    fetcher: (page, search) => getServers(page, search),
    modifyParams: false,
  });

  const servers = data ?? getEmptyPaginationSet<z.infer<typeof serverSchema>>();

  return (
    <Stack>
      <TextInput
        placeholder={t('common.input.search', {})}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        onKeyDown={(e) => {
          const firstServer = servers.data[0];
          if (e.key === 'Enter' && firstServer && !loading && search === debouncedSearch) {
            e.preventDefault();
            navigate(getServerTo(firstServer));
          }
        }}
        className='w-full md:w-65.5'
      />
      {servers.total > servers.perPage && (
        <>
          <Pagination data={servers} onPageSelect={setPage} />
          <Divider />
        </>
      )}
      {loading ? (
        <Spinner.Centered />
      ) : servers.total === 0 ? (
        debouncedSearch ? (
          <NoItems />
        ) : (
          <EmptyState
            flush
            icon={faServer}
            title={t('pages.account.home.empty.title', {})}
            description={t('pages.account.home.empty.description', {})}
          />
        )
      ) : (
        <div className='gap-4 grid md:grid-cols-2'>
          {servers.data.map((server) => (
            <ServerItem key={server.uuid} server={server} to={getServerTo(server)} showSelection={false} />
          ))}
        </div>
      )}
      {servers.total > servers.perPage && (
        <>
          <Divider />
          <Pagination data={servers} onPageSelect={setPage} />
        </>
      )}
    </Stack>
  );
}

function GroupedServersView({ getServerTo }: { getServerTo: (server: z.infer<typeof serverSchema>) => string }) {
  const { t } = useTranslations();
  const { serverGroups, loading } = useServerGroups();

  const sortedServerGroups = useMemo(() => [...serverGroups].sort((a, b) => a.order - b.order), [serverGroups]);
  const serverGroupUuids = useMemo(() => sortedServerGroups.map((g) => g.uuid), [sortedServerGroups]);

  const {
    collisionDetection,
    describeItem,
    activeServer,
    activeServerDndId,
    activeServerSourceUuid,
    blockedTarget,
    placement,
    pendingMove,
    ...dndHandlers
  } = useServerGroupsDnd();

  if (loading) return <Spinner.Centered />;

  if (serverGroups.length === 0) {
    return (
      <EmptyState
        flush
        icon={faLayerGroup}
        title={t('pages.account.home.tabs.groupedServers.page.empty.title', {})}
        description={t('pages.account.home.tabs.groupedServers.page.empty.descriptionReadOnly', {})}
      />
    );
  }

  return (
    <DndBoard
      collisionDetection={collisionDetection}
      describeItem={describeItem}
      {...dndHandlers}
      renderOverlay={() =>
        activeServer ? (
          <div style={{ cursor: 'grabbing' }} className='shadow-xl rounded-xl'>
            <ServerItem
              server={activeServer}
              to={getServerTo(activeServer)}
              showContextMenu
              showForeignServerBadge
              onGroupRemove={() => null}
            />
          </div>
        ) : null
      }
    >
      <DndSortableList id={SERVER_GROUPS_CONTAINER_ID} items={serverGroupUuids}>
        <div className='flex flex-col gap-3'>
          {sortedServerGroups.map((serverGroup) => (
            <SortableItem
              key={serverGroup.uuid}
              id={serverGroup.uuid}
              renderItem={() => (
                <ServerGroupItem
                  serverGroup={serverGroup}
                  sKeyPressedRef={DUMMY_S_KEY_REF}
                  getServerTo={getServerTo}
                  isDropTarget={
                    blockedTarget?.groupUuid === serverGroup.uuid || placement?.groupUuid === serverGroup.uuid
                  }
                  dropBlockedReason={blockedTarget?.groupUuid === serverGroup.uuid ? blockedTarget.reason : null}
                  adoptedServer={placement?.groupUuid === serverGroup.uuid ? activeServer : null}
                  adoptedDndId={placement?.groupUuid === serverGroup.uuid ? activeServerDndId : null}
                  adoptedIndex={placement?.groupUuid === serverGroup.uuid ? placement.index : null}
                  hiddenDndId={placement && activeServerSourceUuid === serverGroup.uuid ? activeServerDndId : null}
                  pendingServer={pendingMove?.groupUuid === serverGroup.uuid ? pendingMove.server : null}
                />
              )}
            />
          ))}
        </div>
      </DndSortableList>
    </DndBoard>
  );
}

export default function ServerSelectorModal() {
  const { t } = useTranslations();
  const navigate = useNavigate();
  const location = useLocation();

  const [startOnGroupedServers] = useStartOnGroupedServers();

  const [activeTab, setActiveTab] = useState<'all' | 'grouped'>(startOnGroupedServers ? 'grouped' : 'all');

  const subPath = location.pathname.replace(/^\/server\/[^/]+/, '');

  const pageName = useMemo(() => {
    const matched = serverRoutes
      .filter((r) => !!r.name)
      .find((r) => subPath === r.path || (r.path !== '/' && subPath.startsWith(r.path + '/')));
    if (!matched?.name) return null;
    return resolveString(matched.name);
  }, [subPath]);

  const getServerTo = useCallback(
    (server: z.infer<typeof serverSchema>) => `/server/${server.uuidShort}${subPath}`,
    [subPath],
  );

  return (
    <Modal opened onClose={() => navigate('/')} title={t('pages.server.selector.title', {})} size='90%'>
      <Text c='dimmed' size='sm' mb='md'>
        {pageName
          ? t('pages.server.selector.descriptionWithPage', { page: pageName }).md()
          : t('pages.server.selector.description', {})}
      </Text>

      <Tabs value={activeTab} onChange={(v) => setActiveTab(v as 'all' | 'grouped')}>
        <Tabs.List mb='md'>
          <Tabs.Tab value='all' leftSection={<FontAwesomeIcon icon={faServer} />}>
            {t('pages.account.home.tabs.allServers.title', {})}
          </Tabs.Tab>
          <Tabs.Tab value='grouped' leftSection={<FontAwesomeIcon icon={faServer} />}>
            {t('pages.account.home.tabs.groupedServers.title', {})}
          </Tabs.Tab>
        </Tabs.List>
      </Tabs>

      <ScrollArea h={500} type='auto'>
        {activeTab === 'all' ? (
          <AllServersView getServerTo={getServerTo} />
        ) : (
          <GroupedServersView getServerTo={getServerTo} />
        )}
      </ScrollArea>
    </Modal>
  );
}
