import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { useAvailablePermissions } from '@/plugins/useAvailablePermissions.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { getDroppedPermissions, parseCallbackUrl, parseRequestedPermissions } from './redirectParams.ts';

export function useApiKeyRedirectParams() {
  const { user } = useAuth();
  const { availablePermissions } = useAvailablePermissions();
  const [searchParams] = useSearchParams();

  const callbackUrl = useMemo(() => parseCallbackUrl(searchParams), [searchParams]);

  const requestedPermissions = useMemo(
    () => parseRequestedPermissions(searchParams, availablePermissions, !!user?.admin),
    [searchParams, availablePermissions, user],
  );

  const droppedPermissions = useMemo(
    () => getDroppedPermissions(searchParams, requestedPermissions),
    [searchParams, requestedPermissions],
  );

  return { searchParams, callbackUrl, requestedPermissions, droppedPermissions };
}
