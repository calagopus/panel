import { useCallback, useEffect, useState } from 'react';
import { httpErrorToHuman } from '@/api/axios.ts';
import getServerGroups from '@/api/me/servers/groups/getServerGroups.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useUserStore } from '@/stores/user.ts';

export function useServerGroups() {
  const { addToast } = useToast();
  const serverGroups = useUserStore((state) => state.serverGroups);
  const setServerGroups = useUserStore((state) => state.setServerGroups);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);

    getServerGroups()
      .then(setServerGroups)
      .catch((err) => {
        setError(err);
        addToast(httpErrorToHuman(err), 'error');
      })
      .finally(() => setLoading(false));
  }, [addToast, setServerGroups]);

  useEffect(reload, [reload]);

  return { serverGroups, loading, error, reload };
}
