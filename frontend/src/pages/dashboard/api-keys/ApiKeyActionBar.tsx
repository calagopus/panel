import { faBan, faCheck, faCloud, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { z } from 'zod';
import deleteApiKey from '@/api/me/api-keys/deleteApiKey.ts';
import updateApiKey from '@/api/me/api-keys/updateApiKey.ts';
import BulkActionButton from '@/elements/BulkActionButton.tsx';
import { ItemPreviewRow } from '@/elements/data-display/ItemPreviewList.tsx';
import SelectionActionBar from '@/elements/SelectionActionBar.tsx';
import { userApiKeySchema } from '@/lib/schemas/user/apiKeys.ts';
import { TableSelection } from '@/plugins/selection/useTableSelection.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function ApiKeyActionBar({
  selection,
  onFinished,
}: {
  selection: TableSelection<z.infer<typeof userApiKeySchema>, 'uuid'>;
  onFinished: () => void;
}) {
  const { t, tItem } = useTranslations();

  const apiKeys = selection.selected.values();
  const disabledApiKeys = apiKeys.filter((apiKey) => !apiKey.enabled);
  const enabledApiKeys = apiKeys.filter((apiKey) => apiKey.enabled);

  const finish = () => {
    selection.clear();
    onFinished();
  };

  return (
    <SelectionActionBar
      opened={selection.selected.size > 0}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.apiKeys.actionBar}
      slotName='apiKeys-actionBar'
    >
      <BulkActionButton
        action='enable'
        label={t('common.button.enable', {})}
        icon={faCheck}
        color='green'
        items={disabledApiKeys}
        disabled={disabledApiKeys.length === 0}
        skipped={apiKeys.length - disabledApiKeys.length}
        itemKey='apiKey'
        verb={t('common.bulkActions.verb.enabled', {})}
        request={(apiKey) => updateApiKey(apiKey.uuid, { enabled: true })}
        onFinished={finish}
      />

      <BulkActionButton
        action='disable'
        label={t('common.button.disable', {})}
        icon={faBan}
        variant='default'
        items={enabledApiKeys}
        disabled={enabledApiKeys.length === 0}
        skipped={apiKeys.length - enabledApiKeys.length}
        itemKey='apiKey'
        verb={t('common.bulkActions.verb.disabled', {})}
        request={(apiKey) => updateApiKey(apiKey.uuid, { enabled: false })}
        onFinished={finish}
      />

      <BulkActionButton
        action='delete'
        label={t('common.button.delete', {})}
        icon={faTrash}
        color='red'
        items={apiKeys}
        itemKey='apiKey'
        verb={t('common.bulkActions.verb.deleted', {})}
        request={(apiKey) => deleteApiKey(apiKey.uuid)}
        onFinished={finish}
        confirm={{
          title: t('pages.account.apiKeys.modal.deleteApiKeys.title', {}),
          content: t('common.modal.deleteFromAccount.content', { name: tItem('apiKey', apiKeys.length) }).md(),
          preview: {
            getKey: (apiKey) => apiKey.uuid,
            render: (apiKey) => (
              <ItemPreviewRow
                icon={<FontAwesomeIcon icon={faCloud} />}
                name={apiKey.name}
                description={`${apiKey.keyStart}...`}
              />
            ),
          },
        }}
      />
    </SelectionActionBar>
  );
}
