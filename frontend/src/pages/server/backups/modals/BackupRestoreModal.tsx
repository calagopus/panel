import { ModalProps } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import { httpErrorToHuman } from '@/api/axios.ts';
import restoreBackup from '@/api/server/backups/restoreBackup.ts';
import Button from '@/elements/buttons/Button.tsx';
import Switch from '@/elements/input/Switch.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import { Modal, ModalFooter } from '@/elements/modals/Modal.tsx';
import { serverBackupSchema } from '@/lib/schemas/server/backups.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';

type Props = ModalProps & {
  backup: z.infer<typeof serverBackupSchema>;
};

export default function BackupRestoreModal({ backup, ...props }: Props) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const server = useServerStore((state) => state.server);
  const updateServer = useServerStore((state) => state.updateServer);
  const navigate = useNavigate();

  const [truncateDirectory, setTruncateDirectory] = useState(false);
  const [restoreStartup, setRestoreStartup] = useState(false);
  const [loading, setLoading] = useState(false);
  const hasStartupMetadata = Object.keys(backup.metadata).length > 0;

  useEffect(() => {
    if (!props.opened) return;

    setTruncateDirectory(false);
    setRestoreStartup(false);
  }, [props.opened]);

  const doRestore = () => {
    setLoading(true);

    restoreBackup(server.uuid, backup.uuid, { truncateDirectory, restoreStartup })
      .then(() => {
        props.onClose();
        addToast(t('pages.server.backups.toast.restoringBackup', {}), 'success');

        navigate(`/server/${server.uuidShort}`);
        updateServer({ status: 'restoring_backup' });
      })
      .catch((msg) => {
        addToast(httpErrorToHuman(msg), 'error');
      })
      .finally(() => setLoading(false));
  };

  return (
    <Modal title={t('pages.server.backups.modal.restoreBackup.title', {})} {...props}>
      <Stack>
        <Switch
          label={t('common.form.truncateDirectory', {})}
          name='truncateDirectory'
          checked={truncateDirectory}
          onChange={(e) => setTruncateDirectory(e.target.checked)}
        />

        <Switch
          label={t('common.form.restoreStartup', {})}
          name='restoreStartup'
          checked={restoreStartup}
          disabled={!hasStartupMetadata}
          description={
            hasStartupMetadata ? undefined : t('pages.server.backups.modal.restoreBackup.noStartupMetadata', {})
          }
          onChange={(e) => setRestoreStartup(e.target.checked)}
        />
      </Stack>

      <ModalFooter>
        <Button color={truncateDirectory ? 'red' : undefined} onClick={doRestore} loading={loading}>
          {t('common.button.restore', {})}
        </Button>
        <Button variant='default' onClick={props.onClose}>
          {t('common.button.close', {})}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
