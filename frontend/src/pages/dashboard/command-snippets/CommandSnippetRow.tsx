import { faClone, faPencil, faTrash } from '@fortawesome/free-solid-svg-icons';
import { z } from 'zod';
import deleteCommandSnippet from '@/api/me/command-snippets/deleteCommandSnippet.ts';
import duplicateCommandSnippet from '@/api/me/command-snippets/duplicateCommandSnippet.ts';
import ContextMenuTableRow, { SelectableRowProps } from '@/elements/data-display/ContextMenuTableRow.tsx';
import { TableData } from '@/elements/data-display/Table.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import NameFormModal from '@/elements/modals/NameFormModal.tsx';
import FormattedTimestamp from '@/elements/time/FormattedTimestamp.tsx';
import { commandSnippetMatcherSummary } from '@/lib/enums.ts';
import { duplicateName } from '@/lib/format/duplicateName.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userCommandSnippetSchema } from '@/lib/schemas/user/commandSnippets.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import CommandSnippetCreateOrUpdateModal from './modals/CommandSnippetCreateOrUpdateModal.tsx';

const nameSchema = userCommandSnippetSchema.shape.name;

interface CommandSnippetRowProps extends SelectableRowProps {
  commandSnippet: z.infer<typeof userCommandSnippetSchema>;
  atLimit?: boolean;
}

export default function CommandSnippetRow({ commandSnippet, atLimit = false, ...rowProps }: CommandSnippetRowProps) {
  const { t } = useTranslations();
  const toastAction = useToastAction();
  const modals = useModalState<'edit' | 'duplicate' | 'delete'>();

  const invalidate = [queryKeys.user.commandSnippets.all()];

  return (
    <>
      <CommandSnippetCreateOrUpdateModal contextCommandSnippet={commandSnippet} {...modals.bind('edit')} />

      <NameFormModal
        {...modals.bind('duplicate')}
        title={t('pages.account.commandSnippets.modal.duplicateCommandSnippet.title', {})}
        label={t('common.form.newName', {})}
        submitLabel={t('common.button.duplicate', {})}
        initialName={duplicateName(commandSnippet.name, nameSchema.maxLength ?? undefined)}
        schema={nameSchema}
        onSubmit={(name) =>
          toastAction(duplicateCommandSnippet(commandSnippet.uuid, name), {
            success: t('pages.account.commandSnippets.modal.duplicateCommandSnippet.toast.duplicated', {}),
            invalidate,
          })
        }
      />

      <ConfirmationModal
        {...modals.bind('delete')}
        title={t('pages.account.commandSnippets.modal.deleteCommandSnippet.title', {})}
        confirm={t('common.button.delete', {})}
        onConfirmed={() =>
          toastAction(deleteCommandSnippet(commandSnippet.uuid), {
            success: t('pages.account.commandSnippets.modal.deleteCommandSnippet.toast.removed', {}),
            invalidate,
          }).then(modals.close)
        }
      >
        {t('common.modal.deleteFromAccount.content', { name: commandSnippet.name }).md()}
      </ConfirmationModal>

      <ContextMenuTableRow
        {...rowProps}
        selectionId={commandSnippet.uuid}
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
            icon: faClone,
            label: t('common.button.duplicate', {}),
            onClick: () => modals.open('duplicate'),
            disabled: atLimit,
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
        registry={window.extensionContext.extensionRegistry.pages.dashboard.commandSnippets.commandSnippetContextMenu}
        registryProps={{ commandSnippet }}
      >
        <TableData>!{commandSnippet.name}</TableData>

        <TableData>{commandSnippetMatcherSummary(commandSnippet.matcher)}</TableData>

        <TableData>
          <FormattedTimestamp timestamp={commandSnippet.created} />
        </TableData>
      </ContextMenuTableRow>
    </>
  );
}
