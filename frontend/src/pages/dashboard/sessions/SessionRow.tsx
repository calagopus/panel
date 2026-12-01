import { faTrash } from '@fortawesome/free-solid-svg-icons';
import { z } from 'zod';
import deleteSession from '@/api/me/sessions/deleteSession.ts';
import CopyOnClick from '@/elements/CopyOnClick.tsx';
import ContextMenuTableRow from '@/elements/data-display/ContextMenuTableRow.tsx';
import { TableData } from '@/elements/data-display/Table.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import FormattedTimestamp from '@/elements/time/FormattedTimestamp.tsx';
import BooleanText from '@/elements/typography/BooleanText.tsx';
import Code from '@/elements/typography/Code.tsx';
import RedactedText from '@/elements/typography/RedactedText.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userSessionSchema } from '@/lib/schemas/user/sessions.ts';
import { useRedactedAddress } from '@/plugins/privacy/useRedactAddresses.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function SessionRow({ session }: { session: z.infer<typeof userSessionSchema> }) {
  const { t } = useTranslations();
  const toastAction = useToastAction();
  const modals = useModalState<'delete'>();
  const displayIp = useRedactedAddress(session.ip);

  return (
    <>
      <ConfirmationModal
        {...modals.bind('delete')}
        title={t('pages.account.sessions.modal.deleteSession.title', {})}
        confirm={t('common.button.delete', {})}
        onConfirmed={() =>
          toastAction(deleteSession(session.uuid), {
            success: t('pages.account.sessions.modal.deleteSession.toast.deleted', {}),
            invalidate: [queryKeys.user.sessions.all()],
          }).then(modals.close)
        }
      >
        {t('pages.account.sessions.modal.deleteSession.content', { ip: displayIp }).md()}
      </ConfirmationModal>

      <ContextMenuTableRow
        items={[
          {
            type: 'action',
            icon: faTrash,
            label: t('common.button.remove', {}),
            disabled: session.isUsing,
            onClick: () => modals.open('delete'),
            color: 'red',
          },
        ]}
        registry={window.extensionContext.extensionRegistry.pages.dashboard.sessions.sessionContextMenu}
        registryProps={{ session }}
      >
        <TableData>
          <CopyOnClick content={session.ip}>
            <Code>
              <RedactedText value={session.ip} />
            </Code>
          </CopyOnClick>
        </TableData>
        <TableData>
          <BooleanText value={session.isUsing} />
        </TableData>
        <TableData>{session.userAgent}</TableData>
        <TableData>
          <FormattedTimestamp timestamp={session.lastUsed} />
        </TableData>
      </ContextMenuTableRow>
    </>
  );
}
