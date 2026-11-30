import { ModalProps } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import reattachNodeBackup from '@/api/admin/nodes/backups/reattachNodeBackup.ts';
import getNodeServers from '@/api/admin/nodes/servers/getNodeServers.ts';
import getServers from '@/api/admin/servers/getServers.ts';
import { httpErrorToHuman } from '@/api/axios.ts';
import Button from '@/elements/buttons/Button.tsx';
import ServerSelect from '@/elements/input/ServerSelect.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import { Modal, ModalFooter } from '@/elements/modals/Modal.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { adminNodeRefSchema } from '@/lib/schemas/admin/nodes.ts';
import { adminServerBackupSchema, adminServerSummarySchema } from '@/lib/schemas/admin/servers.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type Props = ModalProps & {
  node: z.infer<typeof adminNodeRefSchema>;
  backup: z.infer<typeof adminServerBackupSchema>;
};

export default function NodeBackupsReattachModal({ node, backup, ...props }: Props) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [selectedServer, setSelectedServer] = useState<z.infer<typeof adminServerSummarySchema> | null>(
    backup.server ?? null,
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!props.opened) {
      setSelectedServer(backup.server ?? null);
    }
  }, [props.opened]);

  const doReattach = () => {
    if (!selectedServer) {
      return;
    }

    setLoading(true);

    reattachNodeBackup(node.uuid, backup.uuid, { serverUuid: selectedServer.uuid })
      .then(() => {
        props.onClose();
        addToast(t('pages.admin.nodes.tabs.backups.page.toast.reattached', { name: selectedServer.name }), 'success');
        queryClient.invalidateQueries({ queryKey: queryKeys.admin.backups.all() });
      })
      .catch((msg) => {
        addToast(httpErrorToHuman(msg), 'error');
      })
      .finally(() => setLoading(false));
  };

  return (
    <Modal title={t('pages.admin.nodes.tabs.backups.page.modal.reattach.title', {})} {...props}>
      <Stack>
        <p>{t('pages.admin.nodes.tabs.backups.page.modal.reattach.description', {})}</p>

        <ServerSelect<z.infer<typeof adminServerSummarySchema>>
          withAsterisk
          label={t('common.table.columns.server', {})}
          placeholder={t('common.table.columns.server', {})}
          queryKey={backup.isShared ? queryKeys.admin.servers.all() : queryKeys.admin.nodes.servers(node.uuid)}
          paginatedFetcher={(page, search) =>
            backup.isShared ? getServers(page, search) : getNodeServers(node.uuid, page, search)
          }
          value={selectedServer?.uuid ?? null}
          selectedItem={selectedServer}
          onChange={(_, server) => setSelectedServer(server)}
        />
      </Stack>

      <ModalFooter>
        <Button color='red' onClick={doReattach} loading={loading} disabled={!selectedServer}>
          {t('common.button.reattach', {})}
        </Button>
        <Button variant='default' onClick={props.onClose}>
          {t('common.button.close', {})}
        </Button>
      </ModalFooter>
    </Modal>
  );
}
