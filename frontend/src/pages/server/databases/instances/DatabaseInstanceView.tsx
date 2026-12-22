import {
  faArrowsRotate,
  faBoxArchive,
  faDatabase,
  faDownload,
  faFileLines,
  faPencil,
  faTrash,
  faUpload,
  faUsers,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useQueryClient } from '@tanstack/react-query';
import classNames from 'classnames';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import { useShallow } from 'zustand/react/shallow';
import getDatabaseInstance from '@/api/server/databases/instances/getDatabaseInstance.ts';
import { DatabaseInstancePowerAction } from '@/api/server/databases/instances/postDatabaseInstancePower.ts';
import Button from '@/elements/buttons/Button.tsx';
import { ServerCan } from '@/elements/Can.tsx';
import ServerContentContainer from '@/elements/containers/ServerContentContainer.tsx';
import Badge from '@/elements/data-display/Badge.tsx';
import Notification from '@/elements/feedback/Notification.tsx';
import Progress from '@/elements/feedback/Progress.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Tabs from '@/elements/layout/Tabs.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import ResourceView from '@/elements/ResourceView.tsx';
import EstimatedTimeArrival from '@/elements/time/EstimatedTimeArrival.tsx';
import Title from '@/elements/typography/Title.tsx';
import { databaseAgentTypeLabelMapping } from '@/lib/enums.ts';
import { bytesProgressString } from '@/lib/format/size.ts';
import { formatMilliseconds } from '@/lib/format/time.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import {
  serverDatabaseInstanceImagePullProgressSchema,
  serverDatabaseInstanceOperationSchema,
  serverDatabaseInstancePowerStateSchema,
  serverDatabaseInstanceResourceUsageSchema,
  serverDatabaseInstanceWebsocketMessageSchema,
} from '@/lib/schemas/server/databaseInstances.ts';
import { safeParseFromApi } from '@/lib/serialization/api-transform.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useRouteParams } from '@/plugins/useRouteParams.ts';
import { useWebsocket } from '@/plugins/websocket/useWebsocket.ts';
import { SocketEvent, SocketRequest } from '@/plugins/websocket/useWebsocketEvent.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import { useServerStore, useServerStoreApi } from '@/stores/server.ts';
import DatabaseInstanceBackups from './backups/DatabaseInstanceBackups.tsx';
import DatabaseInstanceDatabases from './management/DatabaseInstanceDatabases.tsx';
import DatabaseInstanceUsers from './management/DatabaseInstanceUsers.tsx';
import DatabaseInstanceApplyUpdateModal from './modals/DatabaseInstanceApplyUpdateModal.tsx';
import DatabaseInstanceDeleteModal from './modals/DatabaseInstanceDeleteModal.tsx';
import DatabaseInstanceEditModal from './modals/DatabaseInstanceEditModal.tsx';
import DatabaseInstanceExportModal from './modals/DatabaseInstanceExportModal.tsx';
import DatabaseInstanceImportModal from './modals/DatabaseInstanceImportModal.tsx';
import DatabaseInstanceConnectionBanner from './overview/DatabaseInstanceConnectionBanner.tsx';
import DatabaseInstanceDetails from './overview/DatabaseInstanceDetails.tsx';
import DatabaseInstanceLogs from './overview/DatabaseInstanceLogs.tsx';
import DatabaseInstanceOperations from './overview/DatabaseInstanceOperations.tsx';
import DatabaseInstanceStats from './overview/DatabaseInstanceStats.tsx';

function withPrelude(prelude: string, message: string) {
  return `\x1b[1m\x1b[33m${prelude} \x1b[0m${message}`;
}

function parseJson(value: string | undefined): unknown {
  try {
    return JSON.parse(value ?? '');
  } catch {
    return null;
  }
}

export default function DatabaseInstanceView() {
  const params = useRouteParams<'id'>();
  const { t } = useTranslations();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const serverStoreApi = useServerStoreApi();
  const server = useServerStore((state) => state.server);
  const settings = useGlobalStore((state) => state.settings);
  const powerState = useServerStore((state) => state.databaseInstanceUsage?.state);
  const powerAction = useServerStore((state) => state.databaseInstancePowerAction);
  const restoring = useServerStore((state) => state.databaseInstance?.status === 'restoring_backup');
  const restoreProgress = useServerStore((state) => state.databaseInstanceRestoreProgress);
  const restoreTotal = useServerStore((state) => state.databaseInstanceRestoreTotal);
  const {
    setDatabaseInstance,
    clearDatabaseInstance,
    setDatabaseInstanceUsage,
    setDatabaseInstanceState,
    setDatabaseInstancePowerAction,
    addDatabaseInstanceLog,
    clearDatabaseInstanceLogs,
    setDatabaseInstanceImagePull,
    removeDatabaseInstanceImagePull,
    setDatabaseInstanceOperation,
    failDatabaseInstanceOperation,
    removeDatabaseInstanceOperation,
    resetDatabaseInstanceLiveState,
  } = useServerStore(
    useShallow((state) => ({
      setDatabaseInstance: state.setDatabaseInstance,
      clearDatabaseInstance: state.clearDatabaseInstance,
      setDatabaseInstanceUsage: state.setDatabaseInstanceUsage,
      setDatabaseInstanceState: state.setDatabaseInstanceState,
      setDatabaseInstancePowerAction: state.setDatabaseInstancePowerAction,
      addDatabaseInstanceLog: state.addDatabaseInstanceLog,
      clearDatabaseInstanceLogs: state.clearDatabaseInstanceLogs,
      setDatabaseInstanceImagePull: state.setDatabaseInstanceImagePull,
      removeDatabaseInstanceImagePull: state.removeDatabaseInstanceImagePull,
      setDatabaseInstanceOperation: state.setDatabaseInstanceOperation,
      failDatabaseInstanceOperation: state.failDatabaseInstanceOperation,
      removeDatabaseInstanceOperation: state.removeDatabaseInstanceOperation,
      resetDatabaseInstanceLiveState: state.resetDatabaseInstanceLiveState,
    })),
  );

  const [openModal, setOpenModal] = useState<'edit' | 'applyUpdate' | 'delete' | 'kill' | 'export' | 'import' | null>(
    null,
  );
  const canSeeDatabaseInstanceDatabases = useServerCan('database-instances.databases');
  const canSeeDatabaseInstanceUsers = useServerCan('database-instances.users');
  const canSeeBackups = useServerCan('backups.read');
  const canSeeLogs = useServerCan('database-instances.logs');

  const resource = useResource({
    queryKey: queryKeys.server(server.uuid).databases.instances.detail(params.id!),
    queryFn: () => getDatabaseInstance(server.uuid, params.id!),
    enabled: !!params.id,
  });

  useEffect(() => {
    if (resource.data) {
      setDatabaseInstance(resource.data);
    }
  }, [resource.data, setDatabaseInstance]);

  useEffect(() => () => clearDatabaseInstance(), [clearDatabaseInstance]);

  const onMessage = useCallback(
    (message: z.infer<typeof serverDatabaseInstanceWebsocketMessageSchema>) => {
      const [first, second] = message.args;

      switch (message.event) {
        case SocketEvent.STATS: {
          const usage = safeParseFromApi(serverDatabaseInstanceResourceUsageSchema, parseJson(first));
          if (usage.success) {
            setDatabaseInstanceUsage(usage.data);
          }
          break;
        }
        case SocketEvent.STATUS: {
          const state = serverDatabaseInstancePowerStateSchema.safeParse(first);
          if (state.success) {
            const statusMapping: Record<z.infer<typeof serverDatabaseInstancePowerStateSchema>, string> = {
              offline: t('common.enum.serverState.offline', {}),
              running: t('common.enum.serverState.running', {}),
              starting: t('common.enum.serverState.starting', {}),
              stopping: t('common.enum.serverState.stopping', {}),
            };

            setDatabaseInstanceState(state.data);
            addDatabaseInstanceLog(
              withPrelude(
                settings.server.containerPrelude,
                t('pages.server.databases.instance.message.databaseMarkedAs', { state: statusMapping[state.data] }),
              ),
            );
          }
          break;
        }
        case SocketEvent.CONSOLE_OUTPUT:
          addDatabaseInstanceLog(first);
          break;
        case SocketEvent.DAEMON_MESSAGE:
          addDatabaseInstanceLog(withPrelude(settings.server.containerPrelude, first));
          break;
        case SocketEvent.IMAGE_PULL_PROGRESS: {
          const progress = safeParseFromApi(serverDatabaseInstanceImagePullProgressSchema, parseJson(second));
          if (progress.success) {
            setDatabaseInstanceImagePull(first, progress.data);
          }
          break;
        }
        case SocketEvent.IMAGE_PULL_COMPLETED:
          removeDatabaseInstanceImagePull(first);
          break;
        case SocketEvent.OPERATION_PROGRESS: {
          const operation = safeParseFromApi(serverDatabaseInstanceOperationSchema, parseJson(second));
          if (operation.success) {
            setDatabaseInstanceOperation(first, operation.data);
          }
          break;
        }
        case SocketEvent.OPERATION_COMPLETED: {
          const { databaseInstance, databaseInstanceOperations } = serverStoreApi.getState();
          const operation = databaseInstanceOperations.get(first);

          if (databaseInstance) {
            queryClient
              .invalidateQueries({
                queryKey: queryKeys.server(server.uuid).databases.instances.databases(databaseInstance.uuid),
              })
              .catch(console.error);
          }

          if (!operation) break;

          switch (operation.type) {
            case 'remote_import':
              addToast(
                t('pages.server.databases.instance.toast.operations.remoteImport.completed', {
                  database: operation.db ?? databaseInstance?.name ?? '',
                  source: operation.sourceDb ? `${operation.sourceHost}/${operation.sourceDb}` : operation.sourceHost,
                  time: formatMilliseconds(Math.max(0, Date.now() - operation.startTime.getTime()), false),
                }).md(),
                'success',
              );
              break;
          }

          removeDatabaseInstanceOperation(first);
          break;
        }
        case SocketEvent.OPERATION_ABORTED: {
          const { databaseInstance, databaseInstanceOperations } = serverStoreApi.getState();
          const operation = databaseInstanceOperations.get(first);
          if (!operation) break;

          switch (operation.type) {
            case 'remote_import':
              addToast(
                t('pages.server.databases.instance.toast.operations.remoteImport.aborted', {
                  database: operation.db ?? databaseInstance?.name ?? '',
                  source: operation.sourceDb ? `${operation.sourceHost}/${operation.sourceDb}` : operation.sourceHost,
                }).md(),
                'error',
              );
              break;
          }

          failDatabaseInstanceOperation(first);
          break;
        }
        case SocketEvent.OPERATION_ERROR: {
          const { databaseInstance, databaseInstanceOperations } = serverStoreApi.getState();
          const operation = databaseInstanceOperations.get(first);
          if (!operation) break;

          switch (operation.type) {
            case 'remote_import':
              addToast(
                t('pages.server.databases.instance.toast.operations.remoteImport.failed', {
                  database: operation.db ?? databaseInstance?.name ?? '',
                  source: operation.sourceDb ? `${operation.sourceHost}/${operation.sourceDb}` : operation.sourceHost,
                  error: second,
                }).md(),
                'error',
              );
              break;
          }

          failDatabaseInstanceOperation(first);
          break;
        }
        case SocketEvent.DAEMON_ERROR:
          setDatabaseInstancePowerAction(null);
          addToast(first, 'error');
          break;
      }
    },
    [
      addDatabaseInstanceLog,
      addToast,
      failDatabaseInstanceOperation,
      queryClient,
      removeDatabaseInstanceImagePull,
      removeDatabaseInstanceOperation,
      server.uuid,
      serverStoreApi,
      setDatabaseInstanceImagePull,
      setDatabaseInstanceOperation,
      setDatabaseInstancePowerAction,
      setDatabaseInstanceState,
      setDatabaseInstanceUsage,
      settings.server.containerPrelude,
      t,
    ],
  );

  const connectionLostRef = useRef(false);

  const { connected, status, nextRetryMs, reconnectAttempt, send } = useWebsocket({
    path: `/api/client/servers/${server.uuid}/databases/instances/${params.id}/ws`,
    schema: serverDatabaseInstanceWebsocketMessageSchema,
    enabled: !!resource.data,
    reconnectDelay: 5000,
    onMessage,
    onOpen: () => {
      clearDatabaseInstanceLogs();
      send(JSON.stringify({ event: SocketRequest.SEND_STATS, args: [] }));
      send(JSON.stringify({ event: SocketRequest.SEND_STATUS, args: [] }));
      if (canSeeLogs) {
        send(JSON.stringify({ event: SocketRequest.SEND_LOGS, args: [] }));
      }

      if (connectionLostRef.current && resource.data) {
        connectionLostRef.current = false;
        queryClient
          .invalidateQueries({
            queryKey: queryKeys.server(server.uuid).databases.instances.databases(resource.data.uuid),
          })
          .catch(console.error);
      }
    },
    onClose: () => {
      connectionLostRef.current = true;
      resetDatabaseInstanceLiveState();
    },
  });

  const onPowerAction = (action: DatabaseInstancePowerAction) => {
    setOpenModal(null);
    setDatabaseInstancePowerAction(action);

    send(JSON.stringify({ event: SocketRequest.SET_STATE, args: [action] }));
  };

  const killable = powerState === 'stopping';

  return (
    <ResourceView resource={resource}>
      {(instance) => {
        const showDatabasesTab = canSeeDatabaseInstanceDatabases && instance.type !== 'redis';
        const showUsersTab = canSeeDatabaseInstanceUsers;
        const anyTab = showDatabasesTab || showUsersTab || canSeeBackups || canSeeLogs;
        const offline = !powerState || powerState === 'offline';

        return (
          <ServerContentContainer title={instance.name} hideTitleComponent>
            <ConfirmationModal
              opened={openModal === 'kill'}
              onClose={() => setOpenModal(null)}
              title={t('pages.server.databases.instance.power.modal.forceKill.title', {})}
              confirm={t('common.button.continue', {})}
              onConfirmed={() => onPowerAction('kill')}
            >
              {t('pages.server.databases.instance.power.modal.forceKill.content', {}).md()}
            </ConfirmationModal>
            <DatabaseInstanceEditModal
              instance={instance}
              opened={openModal === 'edit'}
              onClose={() => setOpenModal(null)}
            />
            <DatabaseInstanceApplyUpdateModal
              instance={instance}
              opened={openModal === 'applyUpdate'}
              onClose={() => setOpenModal(null)}
            />
            <DatabaseInstanceDeleteModal
              instance={instance}
              opened={openModal === 'delete'}
              onClose={() => setOpenModal(null)}
              onDeleted={() => navigate(`/server/${server.uuidShort}/databases/instances`)}
            />
            {instance.type === 'redis' && (
              <>
                <DatabaseInstanceExportModal
                  instance={instance}
                  opened={openModal === 'export'}
                  onClose={() => setOpenModal(null)}
                />
                <DatabaseInstanceImportModal
                  instance={instance}
                  opened={openModal === 'import'}
                  onClose={() => setOpenModal(null)}
                />
              </>
            )}

            <Stack gap='lg'>
              <DatabaseInstanceConnectionBanner
                status={status}
                nextRetryMs={nextRetryMs}
                reconnectAttempt={reconnectAttempt}
              />

              {restoring && (
                <Notification loading>
                  <span className='flex flex-row items-center'>
                    {t('pages.server.databases.instance.backups.notification.restoring', {})}
                    <EstimatedTimeArrival className='ml-1' progress={restoreProgress} total={restoreTotal} />
                  </span>

                  <Tooltip label={bytesProgressString(restoreProgress, restoreTotal)} innerClassName='w-full'>
                    <Progress indeterminate={!restoreTotal} value={(restoreProgress / restoreTotal) * 100} />
                  </Tooltip>
                </Notification>
              )}

              <Group justify='space-between'>
                <Group gap='md'>
                  <Title order={1}>{instance.name}</Title>
                  <Badge color='blue' size='lg'>
                    {databaseAgentTypeLabelMapping[instance.type]}
                  </Badge>
                  {instance.isLocked && (
                    <Badge color='green' size='lg'>
                      {t('common.form.locked', {})}
                    </Badge>
                  )}
                  {instance.updateAvailable && (
                    <Badge color='yellow' size='lg'>
                      {t('common.badge.updateAvailable', {})}
                    </Badge>
                  )}
                  {restoring && (
                    <Badge color='orange' size='lg'>
                      {t('pages.server.databases.instance.backups.badge.restoring', {})}
                    </Badge>
                  )}
                  <span className='flex items-center gap-1.5 text-xs text-(--mantine-color-dimmed)'>
                    <span
                      className={classNames(
                        'rounded-full size-2 animate-pulse',
                        connected
                          ? 'bg-(--mantine-color-green-filled)'
                          : status === 'disconnected'
                            ? 'bg-(--mantine-color-red-filled)'
                            : 'bg-(--mantine-color-yellow-filled)',
                      )}
                    />
                    {connected
                      ? t('common.enum.connectionStatus.connected', {})
                      : status === 'disconnected'
                        ? t('pages.server.console.socketDisconnected', {})
                        : t('common.enum.connectionStatus.connecting', {})}
                  </span>
                </Group>

                <Group>
                  <DatabaseInstanceOperations />
                  <ServerCan action='database-instances.power'>
                    <Button
                      color='green'
                      disabled={!connected || restoring || powerState !== 'offline' || powerAction !== null}
                      loading={powerState === 'starting' || powerAction === 'start'}
                      onClick={() => onPowerAction('start')}
                    >
                      {t('common.enum.serverPowerAction.start', {})}
                    </Button>
                    <Button
                      color='gray'
                      disabled={!connected || restoring || !powerState || powerAction !== null}
                      loading={powerAction === 'restart'}
                      onClick={() => onPowerAction('restart')}
                    >
                      {t('common.enum.serverPowerAction.restart', {})}
                    </Button>
                    <Button
                      color='red'
                      disabled={
                        !connected || restoring || !powerState || powerState === 'offline' || powerAction !== null
                      }
                      loading={powerAction === 'stop'}
                      onClick={() => (killable ? setOpenModal('kill') : onPowerAction('stop'))}
                    >
                      {killable
                        ? t('common.enum.serverPowerAction.kill', {})
                        : t('common.enum.serverPowerAction.stop', {})}
                    </Button>
                  </ServerCan>
                  {instance.type === 'redis' && (
                    <>
                      <ServerCan action='database-instances.export'>
                        <ConditionalTooltip
                          enabled={offline}
                          label={t('pages.server.databases.instance.tooltip.offline', {})}
                        >
                          <Button
                            onClick={() => setOpenModal('export')}
                            color='gray'
                            disabled={offline}
                            leftSection={<FontAwesomeIcon icon={faDownload} />}
                          >
                            {t('common.button.export', {})}
                          </Button>
                        </ConditionalTooltip>
                      </ServerCan>
                      <ServerCan action='database-instances.import'>
                        <ConditionalTooltip
                          enabled={offline}
                          label={t('pages.server.databases.instance.tooltip.offline', {})}
                        >
                          <Button
                            onClick={() => setOpenModal('import')}
                            color='gray'
                            disabled={offline}
                            leftSection={<FontAwesomeIcon icon={faUpload} />}
                          >
                            {t('common.button.import', {})}
                          </Button>
                        </ConditionalTooltip>
                      </ServerCan>
                    </>
                  )}
                  {instance.updateAvailable && (
                    <ServerCan action='database-instances.apply-update'>
                      <ConditionalTooltip
                        enabled={instance.isLocked}
                        label={t('pages.server.databases.instance.tooltip.locked', {})}
                      >
                        <Button
                          onClick={() => setOpenModal('applyUpdate')}
                          color='yellow'
                          disabled={instance.isLocked}
                          leftSection={<FontAwesomeIcon icon={faArrowsRotate} />}
                        >
                          {t('pages.server.databases.instance.button.applyUpdate', {})}
                        </Button>
                      </ConditionalTooltip>
                    </ServerCan>
                  )}
                  <ServerCan action='database-instances.update'>
                    <Button
                      onClick={() => setOpenModal('edit')}
                      color='blue'
                      leftSection={<FontAwesomeIcon icon={faPencil} />}
                    >
                      {t('common.button.edit', {})}
                    </Button>
                  </ServerCan>
                  <ServerCan action='database-instances.delete'>
                    <ConditionalTooltip
                      enabled={instance.isLocked}
                      label={t('pages.server.databases.instance.tooltip.locked', {})}
                    >
                      <Button
                        onClick={() => setOpenModal('delete')}
                        color='red'
                        disabled={instance.isLocked}
                        leftSection={<FontAwesomeIcon icon={faTrash} />}
                      >
                        {t('common.button.delete', {})}
                      </Button>
                    </ConditionalTooltip>
                  </ServerCan>
                </Group>
              </Group>

              <div className='grid xl:grid-cols-4 gap-4'>
                <div className='xl:col-span-3 flex flex-col h-[60vh] xl:h-auto'>
                  <DatabaseInstanceStats />
                </div>

                <div className='flex flex-col'>
                  <DatabaseInstanceDetails instance={instance} />
                </div>
              </div>

              {anyTab && (
                <Tabs
                  defaultValue={
                    showDatabasesTab ? 'databases' : showUsersTab ? 'users' : canSeeBackups ? 'backups' : 'logs'
                  }
                  keepMounted={false}
                >
                  <Tabs.List>
                    {showDatabasesTab && (
                      <Tabs.Tab value='databases' leftSection={<FontAwesomeIcon icon={faDatabase} />}>
                        {t('pages.server.databases.instance.view.tabs.databases', {})}
                      </Tabs.Tab>
                    )}
                    {showUsersTab && (
                      <Tabs.Tab value='users' leftSection={<FontAwesomeIcon icon={faUsers} />}>
                        {t('pages.server.databases.instance.view.tabs.users', {})}
                      </Tabs.Tab>
                    )}
                    {canSeeBackups && (
                      <Tabs.Tab value='backups' leftSection={<FontAwesomeIcon icon={faBoxArchive} />}>
                        {t('pages.server.databases.instance.view.tabs.backups', {})}
                      </Tabs.Tab>
                    )}
                    {canSeeLogs && (
                      <Tabs.Tab value='logs' leftSection={<FontAwesomeIcon icon={faFileLines} />}>
                        {t('pages.server.databases.instance.view.tabs.logs', {})}
                      </Tabs.Tab>
                    )}
                  </Tabs.List>

                  {showDatabasesTab && (
                    <Tabs.Panel value='databases' pt='xs'>
                      <DatabaseInstanceDatabases instance={instance} offline={offline} />
                    </Tabs.Panel>
                  )}
                  {showUsersTab && (
                    <Tabs.Panel value='users' pt='xs'>
                      <DatabaseInstanceUsers instance={instance} offline={offline} />
                    </Tabs.Panel>
                  )}
                  {canSeeBackups && (
                    <Tabs.Panel value='backups' pt='xs'>
                      <DatabaseInstanceBackups instance={instance} offline={offline} />
                    </Tabs.Panel>
                  )}
                  {canSeeLogs && (
                    <Tabs.Panel value='logs' pt='xs'>
                      <DatabaseInstanceLogs connected={connected} />
                    </Tabs.Panel>
                  )}
                </Tabs>
              )}
            </Stack>
          </ServerContentContainer>
        );
      }}
    </ResourceView>
  );
}
