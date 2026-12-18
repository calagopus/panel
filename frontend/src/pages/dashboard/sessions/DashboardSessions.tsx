import { faRightFromBracket } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import deleteSessions from '@/api/me/sessions/deleteSessions.ts';
import getSessions from '@/api/me/sessions/getSessions.ts';
import Button from '@/elements/buttons/Button.tsx';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import Table from '@/elements/data-display/Table.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { dashboardSessionTableColumns } from '@/lib/tableColumns.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import SessionRow from './SessionRow.tsx';

export default function DashboardSessions() {
  const { t, tItem } = useTranslations();
  const toastAction = useToastAction();
  const modals = useModalState<'deleteOthers'>();

  const {
    data: sessions,
    tableProps,
    searchProps,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.user.sessions.all(),
    fetcher: getSessions,
  });

  const { data: unfilteredSessions } = useResource({
    queryKey: [...queryKeys.user.sessions.all(), 'others'],
    queryFn: () => getSessions(1, undefined, 2),
    silent: true,
  });
  const hasOtherSessions = (unfilteredSessions ?? sessions)?.data.some((session) => !session.isUsing) ?? false;

  return (
    <AccountContentContainer
      title={t('pages.account.sessions.title', {})}
      {...searchProps}
      contentRight={
        <ConditionalTooltip
          enabled={!!unfilteredSessions && !hasOtherSessions}
          label={t('pages.account.sessions.tooltip.noOtherSessions', {})}
        >
          <Button
            onClick={() => modals.open('deleteOthers')}
            color='red'
            disabled={!hasOtherSessions}
            leftSection={<FontAwesomeIcon icon={faRightFromBracket} />}
          >
            {t('pages.account.sessions.button.deleteOthers', {})}
          </Button>
        </ConditionalTooltip>
      }
      registry={window.extensionContext.extensionRegistry.pages.dashboard.sessions.container}
    >
      <ConfirmationModal
        {...modals.bind('deleteOthers')}
        title={t('pages.account.sessions.modal.deleteOtherSessions.title', {})}
        confirm={t('pages.account.sessions.button.deleteOthers', {})}
        onConfirmed={() =>
          toastAction(deleteSessions(), {
            success: ({ deleted }) =>
              t('pages.account.sessions.modal.deleteOtherSessions.toast.deleted', {
                sessions: tItem('session', deleted),
              }),
            invalidate: [queryKeys.user.sessions.all()],
          }).then(modals.close)
        }
      >
        {t('pages.account.sessions.modal.deleteOtherSessions.content', {}).md()}
      </ConfirmationModal>

      <Table columns={dashboardSessionTableColumns()} {...tableProps}>
        {sessions?.data.map((session) => (
          <SessionRow key={session.uuid} session={session} />
        ))}
      </Table>
    </AccountContentContainer>
  );
}
