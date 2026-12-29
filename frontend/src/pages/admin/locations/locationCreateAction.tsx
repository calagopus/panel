import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { z } from 'zod';
import type { FieldActionFactory } from '@/lib/fieldActions.ts';
import { adminLocationSchema } from '@/lib/schemas/admin/locations.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import LocationCreateOrUpdateModal from './modals/LocationCreateOrUpdateModal.tsx';

export const locationCreateAction =
  (t: ReturnType<typeof useTranslations>['t']): FieldActionFactory<z.infer<typeof adminLocationSchema>> =>
  ({ onSelect }) => ({
    id: 'create',
    label: t('common.button.create', {}),
    description: t('common.form.locationCreateHint', {}),
    icon: faPlus,
    permission: 'locations.create',
    renderModal: ({ opened, onClose }) => (
      <LocationCreateOrUpdateModal
        opened={opened}
        onClose={onClose}
        onLocationCreated={(location) => {
          onClose();
          onSelect(location);
        }}
        showNoLocationsNotice={false}
      />
    ),
  });
