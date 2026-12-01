import { faClipboard, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { z } from 'zod';
import deleteCommandSnippet from '@/api/me/command-snippets/deleteCommandSnippet.ts';
import BulkActionButton from '@/elements/BulkActionButton.tsx';
import { ItemPreviewRow } from '@/elements/data-display/ItemPreviewList.tsx';
import SelectionActionBar from '@/elements/SelectionActionBar.tsx';
import { userCommandSnippetSchema } from '@/lib/schemas/user/commandSnippets.ts';
import { TableSelection } from '@/plugins/selection/useTableSelection.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function CommandSnippetActionBar({
  selection,
  onFinished,
}: {
  selection: TableSelection<z.infer<typeof userCommandSnippetSchema>, 'uuid'>;
  onFinished: () => void;
}) {
  const { t, tItem } = useTranslations();

  const commandSnippets = selection.selected.values();

  return (
    <SelectionActionBar
      opened={selection.selected.size > 0}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.commandSnippets.actionBar}
      slotName='commandSnippets-actionBar'
    >
      <BulkActionButton
        action='delete'
        label={t('common.button.delete', {})}
        icon={faTrash}
        color='red'
        items={commandSnippets}
        itemKey='commandSnippet'
        verb={t('common.bulkActions.verb.deleted', {})}
        request={(commandSnippet) => deleteCommandSnippet(commandSnippet.uuid)}
        onFinished={() => {
          selection.clear();
          onFinished();
        }}
        confirm={{
          title: t('pages.account.commandSnippets.modal.deleteCommandSnippets.title', {}),
          content: t('common.modal.deleteFromAccount.content', {
            name: tItem('commandSnippet', commandSnippets.length),
          }).md(),
          preview: {
            getKey: (commandSnippet) => commandSnippet.uuid,
            render: (commandSnippet) => (
              <ItemPreviewRow
                icon={<FontAwesomeIcon icon={faClipboard} />}
                name={`!${commandSnippet.name}`}
                description={commandSnippet.command}
              />
            ),
          },
        }}
      />
    </SelectionActionBar>
  );
}
