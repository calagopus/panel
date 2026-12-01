import { faTrash } from '@fortawesome/free-solid-svg-icons';
import { z } from 'zod';
import deleteOAuthLink from '@/api/me/oauth-links/deleteOAuthLink.ts';
import ContextMenuTableRow, { SelectableRowProps } from '@/elements/data-display/ContextMenuTableRow.tsx';
import { TableData } from '@/elements/data-display/Table.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import FormattedTimestamp from '@/elements/time/FormattedTimestamp.tsx';
import Code from '@/elements/typography/Code.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userOAuthLinkSchema } from '@/lib/schemas/user/oAuth.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

interface OAuthLinkRowProps extends SelectableRowProps {
  oauthLink: z.infer<typeof userOAuthLinkSchema>;
  isLastLoginMethod?: boolean;
}

export default function OAuthLinkRow({ oauthLink, isLastLoginMethod = false, ...rowProps }: OAuthLinkRowProps) {
  const { t } = useTranslations();
  const toastAction = useToastAction();
  const modals = useModalState<'delete'>();

  const removeBlockedReason = !oauthLink.oauthProvider.userManageable
    ? t('pages.account.oauthLinks.tooltip.notManageable', {})
    : isLastLoginMethod
      ? t('pages.account.oauthLinks.tooltip.lastLoginMethod', {})
      : null;

  return (
    <>
      <ConfirmationModal
        {...modals.bind('delete')}
        title={t('pages.account.oauthLinks.modal.deleteOAuthLink.title', {})}
        confirm={t('common.button.delete', {})}
        onConfirmed={() =>
          toastAction(deleteOAuthLink(oauthLink.uuid), {
            success: t('pages.account.oauthLinks.modal.deleteOAuthLink.toast.removed', {}),
            invalidate: [queryKeys.user.oauthLinks.all()],
          }).then(modals.close)
        }
      >
        {t('pages.account.oauthLinks.modal.deleteOAuthLink.content', { provider: oauthLink.oauthProvider.name }).md()}
      </ConfirmationModal>

      <ContextMenuTableRow
        {...rowProps}
        selectionId={oauthLink.uuid}
        items={[
          {
            type: 'action',
            icon: faTrash,
            disabled: !!removeBlockedReason,
            tooltip: removeBlockedReason ?? undefined,
            label: t('common.button.remove', {}),
            onClick: () => modals.open('delete'),
            color: 'red',
          },
        ]}
        registry={window.extensionContext.extensionRegistry.pages.dashboard.oauthLinks.oauthLinkContextMenu}
        registryProps={{ oauthLink }}
      >
        <TableData>{oauthLink.oauthProvider.name}</TableData>

        <TableData>
          <Code>{oauthLink.identifier}</Code>
        </TableData>

        <TableData>
          <FormattedTimestamp timestamp={oauthLink.lastUsed} showNA />
        </TableData>

        <TableData>
          <FormattedTimestamp timestamp={oauthLink.created} />
        </TableData>
      </ContextMenuTableRow>
    </>
  );
}
