import { faExclamationTriangle, faTimesCircle } from '@fortawesome/free-solid-svg-icons';
import { useCountdown } from '@mantine/hooks';
import { useMemo } from 'react';
import Button from '@/elements/buttons/Button.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import { formatMilliseconds } from '@/lib/format/time.ts';
import { SocketErrorType } from '@/plugins/websocket/Websocket.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';

export default function WebsocketStatusBanner() {
  const { t } = useTranslations();
  const socketError = useServerStore((state) => state.socketError);
  const setSocketError = useServerStore((state) => state.setSocketError);
  const serverIsTransferring = useServerStore((state) => state.server.isTransferring);
  const retryAt = useMemo(
    () => (socketError?.nextRetryMs ? Date.now() + socketError.nextRetryMs : undefined),
    [socketError?.nextRetryMs, socketError?.reconnectAttempt],
  );
  const { count: countdown } = useCountdown({ targetDate: retryAt });

  if (!socketError) {
    return null;
  }

  const isRecoverable = socketError.recoverable;

  const getMessage = () => {
    switch (socketError.type) {
      case SocketErrorType.PERMISSION_DENIED:
        if (serverIsTransferring) {
          return null;
        }
        return socketError.message;

      case SocketErrorType.AUTH_FAILED:
      case SocketErrorType.DAEMON_ERROR:
        return socketError.message;

      case SocketErrorType.CONNECTION_LOST:
      case SocketErrorType.CONNECTION_FAILED:
      default: {
        if (!isRecoverable) {
          return socketError.message;
        }

        const parts = [socketError.message];
        if (retryAt !== undefined && countdown > 0) {
          parts.push(
            t('elements.serverWebsocket.banner.retrying', {
              countdown: formatMilliseconds(countdown),
            }),
          );
        }
        return parts.join(' ');
      }
    }
  };

  const message = getMessage();

  if (!message) {
    return null;
  }

  return (
    <Alert
      icon={isRecoverable ? faExclamationTriangle : faTimesCircle}
      color={isRecoverable ? 'yellow' : 'red'}
      className='mt-2 mx-6'
      withCloseButton={socketError.type === SocketErrorType.DAEMON_ERROR}
      onClose={() => setSocketError(null)}
    >
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <span>{message}</span>
        {socketError.retry && (
          <Button size='xs' color='red' variant='light' onClick={socketError.retry}>
            {t('elements.serverWebsocket.banner.reconnect', {})}
          </Button>
        )}
      </div>
    </Alert>
  );
}
