import { faPencil, faTrash } from '@fortawesome/free-solid-svg-icons';
import { z } from 'zod';
import updateSecurityKey from '@/api/me/security-keys/updateSecurityKey.ts';
import ContextMenuTableRow from '@/elements/data-display/ContextMenuTableRow.tsx';
import { TableData } from '@/elements/data-display/Table.tsx';
import NameFormModal from '@/elements/modals/NameFormModal.tsx';
import FormattedTimestamp from '@/elements/time/FormattedTimestamp.tsx';
import Code from '@/elements/typography/Code.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userSecurityKeyNameSchema, userSecurityKeySchema } from '@/lib/schemas/user/securityKeys.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import SecurityKeyDeleteModal from './modals/SecurityKeyDeleteModal.tsx';

function useDeleteBlockedReason(total: number): string | null {
  const { t } = useTranslations();
  const { user } = useAuth();
  const passwordLoginEnabled = useGlobalStore((state) => state.settings.app.passwordLoginEnabled);

  if (total > 1) return null;
  if (!passwordLoginEnabled) return t('pages.account.securityKeys.tooltip.lastKeyPasswordLoginDisabled', {});
  if (user?.passwordLoginDisabled) return t('pages.account.securityKeys.tooltip.lastKeyPasswordLoginOff', {});
  return null;
}

export default function SecurityKeyRow({
  securityKey,
  total,
}: {
  securityKey: z.infer<typeof userSecurityKeySchema>;
  total: number;
}) {
  const { t } = useTranslations();
  const toastAction = useToastAction();
  const modals = useModalState<'edit' | 'delete'>();
  const deleteBlockedReason = useDeleteBlockedReason(total);

  return (
    <>
      <NameFormModal
        {...modals.bind('edit')}
        title={t('pages.account.securityKeys.modal.editSecurityKey.title', {})}
        submitLabel={t('common.button.update', {})}
        initialName={securityKey.name}
        schema={userSecurityKeyNameSchema}
        onSubmit={(name) =>
          toastAction(updateSecurityKey(securityKey.uuid, { name }), {
            success: t('pages.account.securityKeys.modal.editSecurityKey.toast.updated', {}),
            invalidate: [queryKeys.user.securityKeys.all()],
          })
        }
      />

      <SecurityKeyDeleteModal securityKey={securityKey} total={total} {...modals.bind('delete')} />

      <ContextMenuTableRow
        items={[
          {
            type: 'action',
            icon: faPencil,
            label: t('common.button.edit', {}),
            onClick: () => modals.open('edit'),
            color: 'gray',
          },
          {
            type: 'action',
            icon: faTrash,
            label: t('common.button.delete', {}),
            onClick: () => modals.open('delete'),
            disabled: !!deleteBlockedReason,
            tooltip: deleteBlockedReason ?? undefined,
            color: 'red',
          },
        ]}
        registry={window.extensionContext.extensionRegistry.pages.dashboard.securityKeys.securityKeyContextMenu}
        registryProps={{ securityKey }}
      >
        <TableData>{securityKey.name}</TableData>

        <TableData>
          <Code>{securityKey.credentialId}</Code>
        </TableData>

        <TableData>
          <FormattedTimestamp timestamp={securityKey.lastUsed} showNA />
        </TableData>

        <TableData>
          <FormattedTimestamp timestamp={securityKey.created} />
        </TableData>
      </ContextMenuTableRow>
    </>
  );
}
