import { faLinkSlash, faServer } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import detachTeamServer from '@/api/me/teams/servers/detachTeamServer.ts';
import BulkActionButton from '@/elements/BulkActionButton.tsx';
import { ItemPreviewRow } from '@/elements/data-display/ItemPreviewList.tsx';
import SelectionActionBar from '@/elements/SelectionActionBar.tsx';
import { teamQueryKeys } from '@/lib/domain/teams.ts';
import { serverSchema } from '@/lib/schemas/server/server.ts';
import { userTeamSchema } from '@/lib/schemas/user/teams.ts';
import { TableSelection } from '@/plugins/selection/useTableSelection.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function TeamServerActionBar({
  team,
  selection,
  onFinished,
}: {
  team: z.infer<typeof userTeamSchema>;
  selection: TableSelection<z.infer<typeof serverSchema>, 'uuid'>;
  onFinished: () => void;
}) {
  const { t, tItem } = useTranslations();
  const queryClient = useQueryClient();

  const servers = selection.selected.values();

  return (
    <SelectionActionBar
      opened={selection.selected.size > 0}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.teams.view.servers.actionBar}
      slotName='teamServers-actionBar'
    >
      <BulkActionButton
        action='detach'
        label={t('common.button.detach', {})}
        icon={faLinkSlash}
        color='red'
        items={servers}
        itemKey='instance'
        verb={t('common.bulkActions.verb.detached', {})}
        request={(server) => detachTeamServer(team.uuid, server.uuid)}
        onFinished={() => {
          selection.clear();
          onFinished();
        }}
        onSuccess={() => {
          for (const queryKey of teamQueryKeys(servers.map((server) => server.uuid))) {
            queryClient.invalidateQueries({ queryKey });
          }
        }}
        confirm={{
          title: t('pages.account.teams.tabs.servers.modal.detachServers.title', {}),
          content: t('pages.account.teams.tabs.servers.modal.detachServers.content', {
            servers: tItem('instance', servers.length),
          }).md(),
          preview: {
            getKey: (server) => server.uuid,
            render: (server) => (
              <ItemPreviewRow
                icon={<FontAwesomeIcon icon={faServer} />}
                name={server.name}
                description={server.egg.name}
                meta={server.locationName}
              />
            ),
          },
        }}
      />
    </SelectionActionBar>
  );
}
