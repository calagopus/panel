import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { useShallow } from 'zustand/react/shallow';
import getWebsocketToken from '@/api/server/getWebsocketToken.ts';
import { SocketError, SocketErrorType, Websocket } from '@/plugins/websocket/Websocket.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore, useServerStoreApi } from '@/stores/server.ts';

const MAX_TOKEN_REFRESH_FAILURES = 3;
const TOKEN_EXPIRED_REFRESH_DELAY_MS = 1000;

export default function WebsocketHandler() {
  const serverStoreApi = useServerStoreApi();
  const uuid = useServerStore((state) => state.server.uuid);
  const isTransferring = useServerStore((state) => state.server.isTransferring);
  const nodeMaintenanceEnabled = useServerStore((state) => state.server.nodeMaintenanceEnabled);
  const { t } = useTranslations();
  const { setSocketInstance, setSocketConnectionState, setSocketError, setState } = useServerStore(
    useShallow((state) => ({
      setSocketInstance: state.setSocketInstance,
      setSocketConnectionState: state.setSocketConnectionState,
      setSocketError: state.setSocketError,
      setState: state.setState,
    })),
  );
  const { addToast } = useToast();
  const navigate = useNavigate();

  const socketRef = useRef<Websocket | null>(null);
  const connectingRef = useRef(false);
  const connectAttemptRef = useRef(0);
  const updatingTokenRef = useRef(false);
  const tokenRefreshFailuresRef = useRef(0);
  const refreshUnconfirmedRef = useRef(false);
  const prevIsTransferringRef = useRef(isTransferring);

  const uuidRef = useRef(uuid);

  useEffect(() => {
    uuidRef.current = uuid;
  }, [uuid]);

  const updateToken = (socket: Websocket, delayMs = 0) => {
    const currentUuid = uuidRef.current;
    if (updatingTokenRef.current || !currentUuid) {
      return;
    }

    if (tokenRefreshFailuresRef.current >= MAX_TOKEN_REFRESH_FAILURES) {
      console.error(
        `Websocket token refresh failed ${MAX_TOKEN_REFRESH_FAILURES} times consecutively. Aborting to prevent an infinite loop.`,
      );
      setSocketConnectionState(false);
      setSocketError({
        type: SocketErrorType.AUTH_FAILED,
        message: t('elements.serverWebsocket.error.tokenRefreshLoop', {}),
        recoverable: false,
        reconnectAttempt: 0,
        nextRetryMs: null,
        retry: reconnect,
      });
      return;
    }

    updatingTokenRef.current = true;
    new Promise((resolve) => setTimeout(resolve, delayMs))
      .then(() => getWebsocketToken(currentUuid))
      .then((data) => {
        if (socketRef.current === socket) {
          socket.setToken(data.token, true);
          refreshUnconfirmedRef.current = true;
        }
      })
      .catch((error) => {
        console.error('Failed to refresh websocket token:', error);
        tokenRefreshFailuresRef.current += 1;
      })
      .finally(() => {
        updatingTokenRef.current = false;
      });
  };

  const connect = (uuid: string) => {
    if (connectingRef.current || socketRef.current) {
      return;
    }

    connectingRef.current = true;
    const attempt = ++connectAttemptRef.current;

    getWebsocketToken(uuid)
      .then((data) => {
        if (connectAttemptRef.current !== attempt || socketRef.current) {
          return;
        }

        const socket = new Websocket(uuid);

        socket.on('auth success', () => {
          setSocketConnectionState(true);
          if (serverStoreApi.getState().socketError?.type === SocketErrorType.AUTH_FAILED) {
            setSocketError(null);
          }
          tokenRefreshFailuresRef.current = 0;
          refreshUnconfirmedRef.current = false;
        });

        socket.on('SOCKET_RECONNECT', () => {
          setSocketConnectionState(false);
        });

        socket.on('SOCKET_CLOSE', () => {
          setSocketConnectionState(false);
        });

        socket.on('SOCKET_ERROR', () => {
          setSocketConnectionState(false);
        });

        socket.on('SOCKET_ERROR_STATE', (error: SocketError) => {
          setSocketError(error);

          if (error.type === SocketErrorType.PERMISSION_DENIED && !serverStoreApi.getState().server.isTransferring) {
            navigate('/');
            addToast(error.message, 'error');
          }
        });

        socket.on('SOCKET_ERROR_CLEAR', () => {
          setSocketError(null);
        });

        socket.on('SOCKET_MESSAGE', () => {
          const errorType = serverStoreApi.getState().socketError?.type;
          if (errorType === SocketErrorType.CONNECTION_LOST || errorType === SocketErrorType.CONNECTION_FAILED) {
            setSocketError(null);
          }
        });

        socket.on('status', (status) => setState(status));

        socket.on('daemon error', (message: string) => {
          console.warn('Got error message from daemon socket:', message);
          setSocketError({
            type: SocketErrorType.DAEMON_ERROR,
            message,
            recoverable: true,
            reconnectAttempt: 0,
            nextRetryMs: null,
          });
        });

        socket.on('token expiring', () => updateToken(socket));
        socket.on('token expired', () => {
          socket.setAuthGapped(true);
          if (refreshUnconfirmedRef.current) {
            refreshUnconfirmedRef.current = false;
            tokenRefreshFailuresRef.current += 1;
          }
          updateToken(socket, TOKEN_EXPIRED_REFRESH_DELAY_MS);
        });
        socket.on('jwt error', (error: string) => {
          socket.setAuthGapped(true);
          console.warn('JWT validation error from wings:', error);

          setSocketError({
            type: SocketErrorType.AUTH_FAILED,
            message: t('elements.serverWebsocket.error.authFailed', { error }),
            recoverable: true,
            reconnectAttempt: 0,
            nextRetryMs: null,
          });

          updateToken(socket);
        });

        socket.setToken(data.token).setUseBinary(true).connect(data.socket);

        socketRef.current = socket;
        setSocketInstance(socket);
      })
      .catch((error) => {
        if (connectAttemptRef.current !== attempt) {
          return;
        }

        console.error('Failed to get initial websocket token:', error);
        setSocketError({
          type: SocketErrorType.CONNECTION_FAILED,
          message: t('elements.serverWebsocket.error.authRefreshFailed', {}),
          recoverable: false,
          reconnectAttempt: 0,
          nextRetryMs: null,
          retry: reconnect,
        });
      })
      .finally(() => {
        if (connectAttemptRef.current === attempt) {
          connectingRef.current = false;
        }
      });
  };

  const reconnect = () => {
    if (socketRef.current) {
      socketRef.current.close();
      socketRef.current = null;
      setSocketInstance(null);
    }
    setSocketConnectionState(false);
    setSocketError(null);
    connectingRef.current = false;
    updatingTokenRef.current = false;
    tokenRefreshFailuresRef.current = 0;
    refreshUnconfirmedRef.current = false;

    const currentUuid = uuidRef.current;
    if (currentUuid && !serverStoreApi.getState().server.nodeMaintenanceEnabled) {
      connect(currentUuid);
    }
  };

  useEffect(() => {
    return () => {
      if (socketRef.current) {
        socketRef.current.close();
        socketRef.current = null;
        setSocketInstance(null);
        setSocketConnectionState(false);
        setSocketError(null);
      }
      connectAttemptRef.current += 1;
      connectingRef.current = false;
      updatingTokenRef.current = false;
      tokenRefreshFailuresRef.current = 0;
      refreshUnconfirmedRef.current = false;
    };
  }, [uuid, nodeMaintenanceEnabled]);

  useEffect(() => {
    if (!uuid || socketRef.current || nodeMaintenanceEnabled) {
      return;
    }

    connect(uuid);
  }, [uuid, nodeMaintenanceEnabled]);

  useEffect(() => {
    const wasTransferring = prevIsTransferringRef.current;
    prevIsTransferringRef.current = isTransferring;

    if (!wasTransferring || isTransferring) return;

    if (socketRef.current) {
      socketRef.current.close();
      socketRef.current = null;
      setSocketInstance(null);
      setSocketConnectionState(false);
      setSocketError(null);
    }
    connectingRef.current = false;

    if (uuid && !nodeMaintenanceEnabled) {
      connect(uuid);
    }
  }, [isTransferring]);

  return null;
}
