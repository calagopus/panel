import { faFingerprint, faTrash, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { z } from 'zod';
import deleteOAuthLink from '@/api/me/oauth-links/deleteOAuthLink.ts';
import BulkActionButton from '@/elements/BulkActionButton.tsx';
import { ItemPreviewRow } from '@/elements/data-display/ItemPreviewList.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import SelectionActionBar from '@/elements/SelectionActionBar.tsx';
import { useCustomIcon } from '@/lib/icons.ts';
import { userOAuthLinkSchema } from '@/lib/schemas/user/oAuth.ts';
import { TableSelection } from '@/plugins/selection/useTableSelection.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useOAuthLinkRemoval } from './useOAuthLinkRemoval.ts';

function OAuthLinkListItem({ oauthLink }: { oauthLink: z.infer<typeof userOAuthLinkSchema> }) {
  const icon = useCustomIcon(oauthLink.oauthProvider.icon, faFingerprint);

  return (
    <ItemPreviewRow
      icon={<FontAwesomeIcon icon={icon} />}
      name={oauthLink.oauthProvider.name}
      description={oauthLink.identifier}
    />
  );
}

export default function OAuthLinkActionBar({
  selection,
  totalOAuthLinks,
  onFinished,
}: {
  selection: TableSelection<z.infer<typeof userOAuthLinkSchema>, 'uuid'>;
  totalOAuthLinks: number;
  onFinished: () => void;
}) {
  const { t, tItem } = useTranslations();
  const { removableCount } = useOAuthLinkRemoval(totalOAuthLinks);

  const manageable = selection.selected.values().filter((oauthLink) => oauthLink.oauthProvider.userManageable);
  const removable = manageable.slice(0, removableCount);
  const keptLast = removable.length < manageable.length;
  const skipped = selection.selected.size - manageable.length;

  return (
    <SelectionActionBar
      opened={selection.selected.size > 0}
      registry={window.extensionContext.extensionRegistry.pages.dashboard.oauthLinks.actionBar}
      slotName='oauthLinks-actionBar'
    >
      <BulkActionButton
        action='delete'
        label={t('common.button.remove', {})}
        icon={faTrash}
        color='red'
        items={removable}
        disabled={removable.length === 0}
        itemKey='oauthLink'
        verb={t('common.bulkActions.verb.removed', {})}
        request={(oauthLink) => deleteOAuthLink(oauthLink.uuid)}
        onFinished={() => {
          selection.clear();
          onFinished();
        }}
        confirm={{
          title: t('pages.account.oauthLinks.modal.deleteOAuthLinks.title', {}),
          content: t('common.modal.deleteFromAccount.content', { name: tItem('oauthLink', removable.length) }).md(),
          preview: {
            getKey: (oauthLink) => oauthLink.uuid,
            render: (oauthLink) => <OAuthLinkListItem oauthLink={oauthLink} />,
          },
          alerts: (
            <>
              {skipped > 0 && (
                <Alert color='yellow' icon={faTriangleExclamation}>
                  {t('pages.account.oauthLinks.modal.deleteOAuthLinks.alert.skipped', {
                    oauthLinks: tItem('oauthLink', skipped),
                  })}
                </Alert>
              )}
              {keptLast && (
                <Alert color='yellow' icon={faTriangleExclamation}>
                  {t('pages.account.oauthLinks.modal.deleteOAuthLinks.alert.keptLast', {})}
                </Alert>
              )}
            </>
          ),
        }}
      />
    </SelectionActionBar>
  );
}
