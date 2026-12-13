import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import ReauthenticationModal from '@/elements/auth/ReauthenticationModal.tsx';
import { type ReauthenticationLevel, setReauthenticationPrompt } from '@/lib/auth/reauthentication.ts';
import { queryKeys } from '@/lib/queryKeys.ts';

export default function ReauthenticationHost() {
  const queryClient = useQueryClient();
  const [request, setRequest] = useState<{ resolve: (confirmed: boolean) => void } | null>(null);
  const [level, setLevel] = useState<ReauthenticationLevel>('any');

  useEffect(() => {
    setReauthenticationPrompt({
      open: (requested) =>
        new Promise((resolve) => {
          setLevel(requested);
          setRequest({ resolve });
        }),
      raise: setLevel,
    });

    return () => setReauthenticationPrompt(null);
  }, []);

  const finish = (confirmed: boolean) => {
    if (confirmed) queryClient.invalidateQueries({ queryKey: queryKeys.user.reauthentication.all() });

    request?.resolve(confirmed);
    setRequest(null);
  };

  return (
    <ReauthenticationModal
      opened={!!request}
      level={level}
      onConfirmed={() => finish(true)}
      onClose={() => finish(false)}
    />
  );
}
