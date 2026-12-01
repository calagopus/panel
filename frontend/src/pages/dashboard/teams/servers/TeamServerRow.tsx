import { faLinkSlash } from '@fortawesome/free-solid-svg-icons';
import { z } from 'zod';
import detachTeamServer from '@/api/me/teams/servers/detachTeamServer.ts';
import ContextMenuTableRow, { SelectableRowProps } from '@/elements/data-display/ContextMenuTableRow.tsx';
import { TableData } from '@/elements/data-display/Table.tsx';
import TableLink from '@/elements/data-display/TableLink.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import { isTeamOwner, teamQueryKeys } from '@/lib/domain/teams.ts';
import { serverSchema } from '@/lib/schemas/server/server.ts';
import { userTeamSchema } from '@/lib/schemas/user/teams.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

interface TeamServerRowProps extends SelectableRowProps {
  team: z.infer<typeof userTeamSchema>;
  server: z.infer<typeof serverSchema>;
}

export default function TeamServerRow({ team, server, ...rowProps }: TeamServerRowProps) {
  const { t } = useTranslations();
  const toastAction = useToastAction();
  const modals = useModalState<'detach'>();

  return (
    <>
      <ConfirmationModal
        {...modals.bind('detach')}
        title={t('pages.account.teams.tabs.servers.modal.detachServer.title', {})}
        confirm={t('common.button.detach', {})}
        onConfirmed={() =>
          toastAction(detachTeamServer(team.uuid, server.uuid), {
            success: t('pages.account.teams.tabs.servers.modal.detachServer.toast.detached', {}),
            invalidate: teamQueryKeys([server.uuid]),
          }).then(modals.close)
        }
      >
        {t('pages.account.teams.tabs.servers.modal.detachServer.content', { server: server.name }).md()}
      </ConfirmationModal>

      <ContextMenuTableRow
        {...rowProps}
        selectionId={server.uuid}
        items={[
          {
            type: 'action',
            icon: faLinkSlash,
            label: t('common.button.detach', {}),
            onClick: () => modals.open('detach'),
            color: 'red',
            canAccess: isTeamOwner(team),
          },
        ]}
        registry={window.extensionContext.extensionRegistry.pages.dashboard.teams.view.servers.contextMenu}
        registryProps={{ team, server }}
      >
        <TableData>
          <TableLink to={`/server/${server.uuidShort}`}>{server.name}</TableLink>
        </TableData>

        <TableData>{server.egg.name}</TableData>

        <TableData>{server.locationName}</TableData>
      </ContextMenuTableRow>
    </>
  );
}
