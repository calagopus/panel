import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { z } from 'zod';
import type { FieldActionFactory } from '@/lib/fieldActions.ts';
import { adminNestSchema } from '@/lib/schemas/admin/nests.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import NestCreateModal from './modals/NestCreateModal.tsx';

export const nestCreateAction =
  (
    t: ReturnType<typeof useTranslations>['t'],
    onClick?: () => void,
  ): FieldActionFactory<z.infer<typeof adminNestSchema>> =>
  ({ onSelect }) => ({
    id: 'create',
    label: t('common.button.create', {}),
    description: t('common.form.nestCreateHint', {}),
    icon: faPlus,
    permission: 'nests.create',
    ...(onClick
      ? { onClick }
      : {
          renderModal: ({ opened, onClose }) => (
            <NestCreateModal
              opened={opened}
              onClose={onClose}
              onCreated={(nest) => {
                onClose();
                onSelect(nest);
              }}
            />
          ),
        }),
  });
