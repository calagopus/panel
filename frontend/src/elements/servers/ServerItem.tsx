import {
  faAdd,
  faCheckCircle,
  faCircleXmark,
  faEllipsisVertical,
  faInfoCircle,
  faMinus,
  faPeopleGroup,
  faPlay,
  faRotateRight,
  faSkull,
  faStop,
  faUsers,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useCallback, useMemo } from 'react';
import { NavLink } from 'react-router';
import { z } from 'zod';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Card from '@/elements/data-display/Card.tsx';
import Divider from '@/elements/layout/Divider.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import ContextMenu, { ContextMenuItem } from '@/elements/overlays/ContextMenu.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import ScrollingText from '@/elements/ScrollingText.tsx';
import { statusToColor } from '@/lib/domain/server.ts';
import { serverPowerAction, serverSchema } from '@/lib/schemas/server/server.ts';
import { useBulkPowerActions } from '@/plugins/server/useBulkPowerActions.ts';
import { useServerListShowOthers } from '@/plugins/server/useServerListShowOthers.ts';
import { useServerStats } from '@/plugins/server/useServerStats.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useUserStore } from '@/stores/user.ts';
import ServerAddGroupModal from './modals/ServerAddGroupModal.tsx';
import ServerAllocation from './ServerAllocation.tsx';
import ServerItemStats from './ServerItemStats.tsx';

export default function ServerItem({
  server,
  to,
  showGroupAddButton = false,
  showForeignServerBadge = false,
  showContextMenu = false,
  onGroupRemove,
  isSelected = false,
  onSelectionChange,
  onClick,
  showSelection = true,
  sKeyPressedRef,
}: {
  server: z.infer<typeof serverSchema>;
  to?: string;
  showGroupAddButton?: boolean;
  showForeignServerBadge?: boolean;
  showContextMenu?: boolean;
  onGroupRemove?: () => void;
  isSelected?: boolean;
  onSelectionChange?: (selected: boolean) => void;
  onClick?: (event: React.MouseEvent) => void;
  showSelection?: boolean;
  sKeyPressedRef?: React.RefObject<boolean>;
}) {
  const { t } = useTranslations();
  const { user } = useAuth();
  const serverGroups = useUserStore((state) => state.serverGroups);
  const [serverListShowOthers] = useServerListShowOthers();

  const modals = useModalState<'add-group' | 'kill'>();
  const stats = useServerStats(server);

  const availableServerGroups = useMemo(
    () => serverGroups.filter((g) => !g.serverOrder.includes(server.uuid)),
    [serverGroups, server.uuid],
  );

  const { handleBulkPowerAction, bulkActionLoading } = useBulkPowerActions();

  const state = stats?.state;
  const powerBlocked = !!server.status || server.isSuspended || server.isTransferring || server.nodeMaintenanceEnabled;

  const permissionSet = useMemo(
    () => new Set([...server.permissions, ...(user?.role?.serverPermissions ?? [])]),
    [server.permissions, user?.role?.serverPermissions],
  );
  const canPower = useCallback(
    (action: string) => permissionSet.has('*') || permissionSet.has(action),
    [permissionSet],
  );

  const doPowerAction = useCallback(
    (action: z.infer<typeof serverPowerAction>) => handleBulkPowerAction([server.uuid], action),
    [handleBulkPowerAction, server.uuid],
  );

  const contextMenuItems: ContextMenuItem[] = useMemo(
    () => [
      {
        type: 'action' as const,
        icon: faPlay,
        label: t('common.enum.serverPowerAction.start', {}),
        color: 'gray',
        canAccess: canPower('control.start'),
        disabled: powerBlocked || bulkActionLoading !== null || state !== 'offline',
        onClick: () => doPowerAction('start'),
      },
      {
        type: 'action' as const,
        icon: faRotateRight,
        label: t('common.enum.serverPowerAction.restart', {}),
        canAccess: canPower('control.restart'),
        disabled: powerBlocked || bulkActionLoading !== null || !state,
        onClick: () => doPowerAction('restart'),
      },
      {
        type: 'action' as const,
        icon: faStop,
        label: t('common.enum.serverPowerAction.stop', {}),
        color: 'red',
        canAccess: canPower('control.stop'),
        disabled: powerBlocked || bulkActionLoading !== null || !state || state === 'offline',
        onClick: () => doPowerAction('stop'),
      },
      {
        type: 'action' as const,
        icon: faSkull,
        label: t('common.enum.serverPowerAction.kill', {}),
        color: 'red',
        hidden: state !== 'stopping',
        canAccess: canPower('control.stop'),
        disabled: powerBlocked || bulkActionLoading !== null,
        onClick: () => modals.open('kill'),
      },
    ],
    [t, doPowerAction, canPower, powerBlocked, bulkActionLoading, state],
  );

  return (
    <>
      <ServerAddGroupModal server={server} {...modals.bind('add-group')} />

      <ConfirmationModal
        {...modals.bind('kill')}
        title={t('pages.server.console.power.modal.forceStop.title', {})}
        confirm={t('common.button.continue', {})}
        onConfirmed={() => doPowerAction('kill')}
      >
        {t('pages.server.console.power.modal.forceStop.content', {}).md()}
      </ConfirmationModal>

      <ContextMenu enabled={showContextMenu} items={contextMenuItems}>
        {({ items, openMenu }) => (
          <div className='min-w-0'>
            <div
              onClick={onClick}
              onContextMenu={(e) => {
                e.preventDefault();
                openMenu(e.clientX, e.clientY);
              }}
              className='min-w-0'
            >
              <NavLink
                to={to ?? `/server/${server.uuidShort}`}
                className='block min-w-0'
                onClick={(e) => {
                  if (sKeyPressedRef?.current) {
                    e.preventDefault();
                  }
                }}
              >
                <Card
                  className='@container duration-200 h-full flex flex-col justify-between rounded-xl! overflow-hidden min-w-0'
                  leftStripeClassName={statusToColor(stats?.state)}
                  hoverable
                >
                  <div className='flex flex-col @md:flex-row @md:items-center gap-2 justify-between overflow-hidden min-w-0'>
                    <div className='flex gap-2 items-center min-w-0 flex-1'>
                      {showSelection && (
                        <Tooltip
                          label={
                            isSelected
                              ? t('pages.account.home.bulkActions.deselect', {})
                              : t('pages.account.home.bulkActions.select', {})
                          }
                        >
                          <ActionIcon
                            size='input-sm'
                            variant={isSelected ? undefined : 'light'}
                            color={isSelected ? 'green' : 'gray'}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              onSelectionChange?.(!isSelected);
                            }}
                          >
                            <FontAwesomeIcon icon={isSelected ? faCheckCircle : faCircleXmark} />
                          </ActionIcon>
                        </Tooltip>
                      )}
                      <span className='text-xl font-medium flex items-center gap-2 min-w-0 flex-1'>
                        <ScrollingText className='flex-1'>{server.name}</ScrollingText>
                        {showForeignServerBadge && !server.isOwner && (
                          <Tooltip label={t('pages.account.home.tooltip.foreign', {})}>
                            <FontAwesomeIcon
                              size='sm'
                              icon={faUsers}
                              className='shrink-0 text-(--mantine-color-yellow-filled)'
                            />
                          </Tooltip>
                        )}
                        {server.team && (
                          <Tooltip label={t('pages.account.home.tooltip.team', { team: server.team.name })}>
                            <FontAwesomeIcon size='sm' icon={faPeopleGroup} className='shrink-0' />
                          </Tooltip>
                        )}
                        {!serverListShowOthers && serverGroups.every((g) => !g.serverOrder.includes(server.uuid)) && (
                          <Tooltip label={t('pages.account.home.tooltip.noGroup', {})}>
                            <FontAwesomeIcon size='sm' icon={faInfoCircle} className='shrink-0' />
                          </Tooltip>
                        )}
                      </span>
                    </div>
                    <div className='flex flex-row items-center min-w-0 @md:justify-end @md:max-w-none'>
                      <ServerAllocation server={server} />
                      {showGroupAddButton && (
                        <Tooltip
                          label={
                            availableServerGroups.length === 0
                              ? t('pages.account.home.tooltip.noGroups', {})
                              : t('pages.account.home.tooltip.addToGroup', {})
                          }
                          className='ml-2'
                        >
                          <ActionIcon
                            size='input-sm'
                            variant='light'
                            disabled={availableServerGroups.length === 0}
                            onClick={(e) => {
                              e.preventDefault();
                              modals.open('add-group');
                            }}
                          >
                            <FontAwesomeIcon icon={faAdd} />
                          </ActionIcon>
                        </Tooltip>
                      )}
                      {onGroupRemove && (
                        <Tooltip label={t('pages.account.home.tooltip.removeFromGroup', {})} className='ml-2'>
                          <ActionIcon
                            size='input-sm'
                            color='red'
                            variant='light'
                            onClick={(e) => {
                              e.preventDefault();
                              onGroupRemove();
                            }}
                          >
                            <FontAwesomeIcon icon={faMinus} />
                          </ActionIcon>
                        </Tooltip>
                      )}
                      {showContextMenu && items.some((item) => !item.hidden && item.canAccess !== false) && (
                        <Tooltip label={t('common.form.powerAction', {})} className='ml-2'>
                          <ActionIcon
                            size='input-sm'
                            variant='light'
                            color='gray'
                            loading={bulkActionLoading !== null}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              const rect = e.currentTarget.getBoundingClientRect();
                              openMenu(rect.left, rect.bottom);
                            }}
                          >
                            <FontAwesomeIcon icon={faEllipsisVertical} />
                          </ActionIcon>
                        </Tooltip>
                      )}
                    </div>
                  </div>

                  <div className='flex flex-col justify-between'>
                    <Divider my='md' />

                    <ServerItemStats server={server} />
                  </div>
                </Card>
              </NavLink>
            </div>
          </div>
        )}
      </ContextMenu>
    </>
  );
}
