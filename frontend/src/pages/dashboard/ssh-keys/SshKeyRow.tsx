import { faPencil, faTrash } from '@fortawesome/free-solid-svg-icons';
import { z } from 'zod';
import deleteSshKey from '@/api/me/ssh-keys/deleteSshKey.ts';
import updateSshKey from '@/api/me/ssh-keys/updateSshKey.ts';
import CopyOnClick from '@/elements/CopyOnClick.tsx';
import ContextMenuTableRow, { SelectableRowProps } from '@/elements/data-display/ContextMenuTableRow.tsx';
import { TableData } from '@/elements/data-display/Table.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import NameFormModal from '@/elements/modals/NameFormModal.tsx';
import FormattedTimestamp from '@/elements/time/FormattedTimestamp.tsx';
import Code from '@/elements/typography/Code.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userSshKeyNameSchema, userSshKeySchema } from '@/lib/schemas/user/sshKeys.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

interface SshKeyRowProps extends SelectableRowProps {
  sshKey: z.infer<typeof userSshKeySchema>;
}

export default function SshKeyRow({ sshKey, ...rowProps }: SshKeyRowProps) {
  const { t } = useTranslations();
  const toastAction = useToastAction();
  const modals = useModalState<'edit' | 'delete'>();

  const invalidate = [queryKeys.user.sshKeys.all()];

  return (
    <>
      <NameFormModal
        {...modals.bind('edit')}
        title={t('pages.account.sshKeys.modal.editSshKey.title', {})}
        submitLabel={t('common.button.edit', {})}
        initialName={sshKey.name}
        schema={userSshKeyNameSchema}
        onSubmit={(name) =>
          toastAction(updateSshKey(sshKey.uuid, { name }), {
            success: t('pages.account.sshKeys.modal.editSshKey.toast.updated', {}),
            invalidate,
          })
        }
      />

      <ConfirmationModal
        {...modals.bind('delete')}
        title={t('pages.account.sshKeys.modal.deleteSshKey.title', {})}
        confirm={t('common.button.delete', {})}
        onConfirmed={() =>
          toastAction(deleteSshKey(sshKey.uuid), {
            success: t('pages.account.sshKeys.modal.deleteSshKey.toast.removed', {}),
            invalidate,
          }).then(modals.close)
        }
      >
        {t('common.modal.deleteFromAccount.content', { name: sshKey.name }).md()}
      </ConfirmationModal>

      <ContextMenuTableRow
        {...rowProps}
        selectionId={sshKey.uuid}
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
            color: 'red',
          },
        ]}
        registry={window.extensionContext.extensionRegistry.pages.dashboard.sshKeys.sshKeyContextMenu}
        registryProps={{ sshKey }}
      >
        <TableData>{sshKey.name}</TableData>

        <TableData>
          <CopyOnClick content={sshKey.fingerprint}>
            <Code>{sshKey.fingerprint}</Code>
          </CopyOnClick>
        </TableData>

        <TableData>
          <FormattedTimestamp timestamp={sshKey.created} />
        </TableData>
      </ContextMenuTableRow>
    </>
  );
}
