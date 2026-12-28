import { ModalProps } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { z } from 'zod';
import attachTeamServer from '@/api/me/teams/servers/attachTeamServer.ts';
import getAvailableTeamServers from '@/api/me/teams/servers/getAvailableTeamServers.ts';
import ServerMultiSelect from '@/elements/input/ServerMultiSelect.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import FormModalFooter from '@/elements/modals/FormModalFooter.tsx';
import { Modal } from '@/elements/modals/Modal.tsx';
import { teamQueryKeys } from '@/lib/domain/teams.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { serverSchema } from '@/lib/schemas/server/server.ts';
import { userTeamSchema } from '@/lib/schemas/user/teams.ts';
import { useBulkAction } from '@/plugins/selection/useBulkAction.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type Props = ModalProps & {
  team: z.infer<typeof userTeamSchema>;
};

export default function TeamServerAttachModal({ team, ...props }: Props) {
  const { t } = useTranslations();
  const queryClient = useQueryClient();
  const { run, loading } = useBulkAction();

  const [servers, setServers] = useState<z.infer<typeof serverSchema>[]>([]);

  const handleClose = () => {
    setServers([]);
    props.onClose();
  };

  const doAttach = async () => {
    const { successful } = await run({
      action: 'attach',
      items: servers,
      itemKey: 'instance',
      verb: t('common.bulkActions.verb.attached', {}),
      request: (server) => attachTeamServer(team.uuid, server.uuid),
    });

    if (successful > 0) {
      for (const queryKey of teamQueryKeys(servers.map((server) => server.uuid))) {
        queryClient.invalidateQueries({ queryKey });
      }

      handleClose();
    }
  };

  return (
    <Modal title={t('pages.account.teams.tabs.servers.modal.attachServers.title', {})} {...props} onClose={handleClose}>
      <Stack>
        <ServerMultiSelect
          withAsterisk
          label={t('common.form.instances', {})}
          description={
            servers.some((server) => server.team)
              ? t('pages.account.teams.tabs.servers.modal.attachServers.form.serversMoveDescription', {})
              : t('pages.account.teams.tabs.servers.modal.attachServers.form.serversDescription', {})
          }
          queryKey={queryKeys.user.teams.availableServers(team.uuid)}
          paginatedFetcher={(page, search) => getAvailableTeamServers(team.uuid, page, search)}
          value={servers}
          onChange={setServers}
        />

        <FormModalFooter
          submitLabel={t('pages.account.teams.tabs.servers.button.attach', {})}
          onSubmit={doAttach}
          loading={loading === 'attach'}
          disabled={servers.length === 0}
          onClose={handleClose}
        />
      </Stack>
    </Modal>
  );
}
