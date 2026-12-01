import { faKey, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { z } from 'zod';
import deleteSshKey from '@/api/me/ssh-keys/deleteSshKey.ts';
import BulkActionButton from '@/elements/BulkActionButton.tsx';
import { ItemPreviewRow } from '@/elements/data-display/ItemPreviewList.tsx';
import SelectionActionBar from '@/elements/SelectionActionBar.tsx';
import { userSshKeySchema } from '@/lib/schemas/user/sshKeys.ts';
import { TableSelection } from '@/plugins/selection/useTableSelection.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function SshKeyActionBar({
  selection,
  onFinished,
}: {
  selection: TableSelection<z.infer<typeof userSshKeySchema>, 'uuid'>;
  onFinished: () => void;
}) {
  const { t, tItem } = useTranslations();

  const sshKeys = selection.selected.values();

  return (
    <SelectionActionBar
      opened={selection.selected.size > 0}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.sshKeys.actionBar}
      slotName='sshKeys-actionBar'
    >
      <BulkActionButton
        action='delete'
        label={t('common.button.delete', {})}
        icon={faTrash}
        color='red'
        items={sshKeys}
        itemKey='sshKey'
        verb={t('common.bulkActions.verb.deleted', {})}
        request={(sshKey) => deleteSshKey(sshKey.uuid)}
        onFinished={() => {
          selection.clear();
          onFinished();
        }}
        confirm={{
          title: t('pages.account.sshKeys.modal.deleteSshKeys.title', {}),
          content: t('common.modal.deleteFromAccount.content', { name: tItem('sshKey', sshKeys.length) }).md(),
          preview: {
            getKey: (sshKey) => sshKey.uuid,
            render: (sshKey) => (
              <ItemPreviewRow
                icon={<FontAwesomeIcon icon={faKey} />}
                name={sshKey.name}
                description={sshKey.fingerprint}
              />
            ),
          },
        }}
      />
    </SelectionActionBar>
  );
}
