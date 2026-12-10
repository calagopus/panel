import { useState } from 'react';
import { z } from 'zod';
import updateEggUsingRepository from '@/api/admin/nests/eggs/updateEggUsingRepository.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import { adminEggSchema } from '@/lib/schemas/admin/eggs.ts';
import { adminNestSchema } from '@/lib/schemas/admin/nests.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export function useInstalledEggUpdate(
  egg: z.infer<typeof adminEggSchema>,
  nest: z.infer<typeof adminNestSchema>,
  onUpdated: () => void,
) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const [loading, setLoading] = useState(false);

  const update = () => {
    setLoading(true);

    updateEggUsingRepository(nest.uuid, egg.uuid)
      .then(() => {
        addToast(t('pages.admin.eggLibrary.tabs.installed.page.toast.updated', { egg: egg.name }), 'success');
        onUpdated();
      })
      .catch((msg) => addToast(httpErrorToHuman(msg), 'error'))
      .finally(() => setLoading(false));
  };

  return { update, loading };
}
