import { ModalProps } from '@mantine/core';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import Button from '@/elements/buttons/Button.tsx';
import Switch from '@/elements/input/Switch.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import { Modal, ModalFooter } from '@/elements/modals/Modal.tsx';
import { adminBackendExtensionSchema } from '@/lib/schemas/admin/backendExtension.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

interface Props extends ModalProps {
  extension: z.infer<typeof adminBackendExtensionSchema> | null;
  onRemove: (removeMigrations: boolean) => void;
  removing: boolean;
}

export default function RemoveExtensionModal({ extension, onRemove, removing, ...props }: Props) {
  const { t } = useTranslations();
  const [removeMigrations, setRemoveMigrations] = useState(false);

  useEffect(() => {
    if (props.opened) setRemoveMigrations(false);
  }, [props.opened]);

  return (
    <Modal title={t('pages.admin.extensions.modal.remove.title', {})} {...props}>
      {t('pages.admin.extensions.modal.remove.content', {
        packageName: extension?.metadataToml.packageName || '',
      }).md()}

      <Stack mt='md'>
        <Switch
          label={t('pages.admin.extensions.modal.remove.form.removeMigrations', {})}
          name='remove_migrations'
          checked={removeMigrations}
          onChange={(e) => setRemoveMigrations(e.target.checked)}
        />
      </Stack>

      <ModalFooter>
        <Button color='red' loading={removing} onClick={() => onRemove(removeMigrations)}>
          {t('common.button.delete', {})}
        </Button>
        <Button variant='default' onClick={() => props.onClose()}>
          {t('common.button.close', {})}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
