import { load } from 'js-yaml';
import { httpErrorToHuman } from '@/api/axios.ts';
import importSchedule from '@/api/server/schedules/importSchedule.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';

const parseSchedule = (text: string): unknown => (text.startsWith('{') ? JSON.parse(text) : load(text));

export function useScheduleImport(onImported: () => void) {
  const { t } = useTranslations();
  const { addToast, addPendingToast } = useToast();
  const serverUuid = useServerStore((state) => state.server.uuid);

  return async (file: File) => {
    let data: unknown;

    try {
      data = parseSchedule((await file.text()).trim());
    } catch (error) {
      addToast(t('pages.server.schedules.toast.parseError', { error: String(error) }), 'error');
      return;
    }

    const toast = addPendingToast(t('common.toast.importing', { file: file.name }));

    try {
      await importSchedule(serverUuid, data as object);
      toast.settle(t('pages.server.schedules.toast.imported', {}), 'success');
      onImported();
    } catch (error) {
      toast.settle(httpErrorToHuman(error), 'error');
    }
  };
}
