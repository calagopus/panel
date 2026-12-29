import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { z } from 'zod';
import type { FieldActionFactory } from '@/lib/fieldActions.ts';
import { fullUserSchema } from '@/lib/schemas/user.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import OwnerCreateModal from './modals/OwnerCreateModal.tsx';

export const ownerCreateAction =
  (t: ReturnType<typeof useTranslations>['t']): FieldActionFactory<z.infer<typeof fullUserSchema>> =>
  ({ search, onSelect }) => ({
    id: 'create',
    label: t('common.button.create', {}),
    description: t('pages.admin.servers.tabs.general.page.form.ownerCreateHint', {}),
    icon: faPlus,
    permission: 'users.create',
    renderModal: ({ opened, onClose }) => (
      <OwnerCreateModal
        opened={opened}
        onClose={onClose}
        initialSearch={search}
        onCreated={(user) => {
          onClose();
          onSelect(user);
        }}
      />
    ),
  });
