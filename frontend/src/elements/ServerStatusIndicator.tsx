import { faPlay, faRotateRight, faSkull, faStop } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useState } from 'react';
import { NavLink } from 'react-router';
import { z } from 'zod';
import { useShallow } from 'zustand/react/shallow';
import Button from '@/elements/buttons/Button.tsx';
import Card from '@/elements/data-display/Card.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import ScrollingText from '@/elements/ScrollingText.tsx';
import RollingDuration from '@/elements/time/RollingDuration.tsx';
import { serverPowerAction } from '@/lib/schemas/server/server.ts';
import { useServerStatusLabel } from '@/plugins/server/useServerStatusLabel.tsx';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useRouteParams } from '@/plugins/useRouteParams.ts';
import { SocketRequest } from '@/plugins/websocket/useWebsocketEvent.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';

export default function ServerStatusIndicator() {
  const { t } = useTranslations();
  const params = useRouteParams<'id'>();
  const [open, setOpen] = useState(false);
  const { server, state, stats, socketInstance, socketConnected } = useServerStore(
    useShallow((state) => ({
      server: state.server,
      state: state.state,
      stats: state.stats,
      socketInstance: state.socketInstance,
      socketConnected: state.socketConnected,
    })),
  );

  const canStart = useServerCan('control.start');
  const canStop = useServerCan('control.stop');
  const canRestart = useServerCan('control.restart');

  const killable = state === 'stopping';
  const isOffline = state === 'offline';
  const hasPower = canStart || canStop;
  const startPrimary = canStart && (isOffline || !canStop);
  const showRestart = canRestart && !isOffline;

  const powerBlocked =
    !socketConnected || !!server.status || server.isSuspended || server.isTransferring || server.nodeMaintenanceEnabled;

  const { indicator, label } = useServerStatusLabel();

  const uptime = state === 'running' && stats?.uptime ? stats.uptime : null;

  const onPowerAction = (action: z.infer<typeof serverPowerAction> | 'kill-confirmed') => {
    if (action === 'kill') {
      return setOpen(true);
    }

    if (socketInstance) {
      setOpen(false);
      socketInstance.send(SocketRequest.SET_STATE, action === 'kill-confirmed' ? 'kill' : action);
    }
  };

  useEffect(() => {
    if (state === 'offline') {
      setOpen(false);
    }
  }, [state]);

  if (!params.id) {
    return null;
  }

  const buttonAction = startPrimary ? 'start' : killable ? 'kill' : 'stop';

  return (
    <>
      <NavLink to={`/server/${params.id}`} className='block'>
        <Card p='xs' className='min-h-fit' hoverable>
          <div className='h-5 flex items-center min-w-0'>
            <span className='text-sm font-medium min-w-0 flex-1'>
              <ScrollingText>{server.name}</ScrollingText>
            </span>
          </div>

          <div className='h-4 flex items-center gap-2 min-w-0'>
            <span className='size-3 shrink-0 flex items-center justify-center'>{indicator}</span>
            <span className='text-xs leading-4 truncate text-(--mantine-color-dimmed)'>{label}</span>
            {uptime && (
              <span className='text-xs leading-4 ml-auto shrink-0 text-(--mantine-color-dimmed)'>
                <RollingDuration milliseconds={uptime} withSeconds={false} />
              </span>
            )}
          </div>

          {(hasPower || showRestart) && (
            <div
              className='flex gap-2 mt-2'
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
            >
              {hasPower && (
                <Button
                  size='xs'
                  color={startPrimary ? 'green' : 'red'}
                  disabled={powerBlocked || (startPrimary ? !isOffline : isOffline)}
                  onClick={() => onPowerAction(buttonAction)}
                  className='flex-1 min-w-0'
                  leftSection={<FontAwesomeIcon icon={startPrimary ? faPlay : killable ? faSkull : faStop} size='xs' />}
                >
                  {t(`common.enum.serverPowerAction.${buttonAction}`, {})}
                </Button>
              )}
              {showRestart &&
                (hasPower ? (
                  <Tooltip label={t('common.enum.serverPowerAction.restart', {})}>
                    <Button
                      size='xs'
                      color='gray'
                      disabled={powerBlocked}
                      onClick={() => onPowerAction('restart')}
                      className='px-2.5!'
                    >
                      <FontAwesomeIcon icon={faRotateRight} size='xs' />
                    </Button>
                  </Tooltip>
                ) : (
                  <Button
                    size='xs'
                    color='gray'
                    disabled={powerBlocked}
                    onClick={() => onPowerAction('restart')}
                    fullWidth
                    leftSection={<FontAwesomeIcon icon={faRotateRight} size='xs' />}
                  >
                    {t('common.enum.serverPowerAction.restart', {})}
                  </Button>
                ))}
            </div>
          )}
        </Card>
      </NavLink>

      <ConfirmationModal
        opened={open}
        onClose={() => setOpen(false)}
        title={t('pages.server.console.power.modal.forceStop.title', {})}
        confirm={t('common.button.continue', {})}
        onConfirmed={() => onPowerAction('kill-confirmed')}
      >
        {t('pages.server.console.power.modal.forceStop.content', {})}
      </ConfirmationModal>
    </>
  );
}
