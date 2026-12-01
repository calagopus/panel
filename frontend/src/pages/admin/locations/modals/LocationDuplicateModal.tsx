import { ModalProps } from '@mantine/core';
import { z } from 'zod';
import duplicateLocation from '@/api/admin/locations/duplicateLocation.ts';
import ResourceDuplicateModal from '@/elements/modals/ResourceDuplicateModal.tsx';
import { adminLocationSchema } from '@/lib/schemas/admin/locations.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function LocationDuplicateModal({
  location,
  ...props
}: ModalProps & { location: z.infer<typeof adminLocationSchema> }) {
  const { t } = useTranslations();

  return (
    <ResourceDuplicateModal
      {...props}
      resourceName={t('pages.admin.locations.resourceName', {})}
      sourceName={location.name}
      duplicate={(name) => duplicateLocation(location.uuid, name)}
      redirectTo={(duplicated) => `/admin/locations/${duplicated.uuid}`}
    />
  );
}
