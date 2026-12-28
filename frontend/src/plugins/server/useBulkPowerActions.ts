import { useState } from 'react';
import { z } from 'zod';
import sendPowerAction from '@/api/server/sendPowerAction.ts';
import { serverPowerAction } from '@/lib/schemas/server/server.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export function useBulkPowerActions() {
  const { t, tItem } = useTranslations();
  const { addToast } = useToast();
  const [bulkActionLoading, setBulkActionLoading] = useState<z.infer<typeof serverPowerAction> | null>(null);

  const handleBulkPowerAction = async (serverUuids: string[], action: z.infer<typeof serverPowerAction>) => {
    if (serverUuids.length === 0) {
      addToast(t('common.bulkActions.nothingToDo', {}), 'info');
      return;
    }

    setBulkActionLoading(action);

    const results = await Promise.allSettled(serverUuids.map((uuid) => sendPowerAction(uuid, action)));

    const successful = results.filter((r) => r.status === 'fulfilled').length;
    const failed = results.filter((r) => r.status === 'rejected').length;

    const actionPastTenseMap: Record<
      z.infer<typeof serverPowerAction>,
      'started' | 'stopped' | 'restarted' | 'killed'
    > = {
      start: 'started',
      stop: 'stopped',
      restart: 'restarted',
      kill: 'killed',
    };
    const actionPastTense = actionPastTenseMap[action];

    if (failed === 0) {
      addToast(
        t('common.bulkActions.success', {
          items: tItem('instance', successful),
          action: t(`common.bulkActions.verb.${actionPastTense}`, {}),
        }),
        'success',
      );
    } else {
      addToast(
        t('common.bulkActions.partial', {
          successfulItems: tItem('instance', successful),
          failedItems: tItem('instance', failed),
          action: t(`common.bulkActions.verb.${actionPastTense}`, {}),
        }),
        'warning',
      );
    }

    setBulkActionLoading(null);
  };

  return { handleBulkPowerAction, bulkActionLoading };
}
