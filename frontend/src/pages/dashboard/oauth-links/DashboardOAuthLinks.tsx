import { faChevronDown, faFingerprint, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useNavigate } from 'react-router';
import getOAuthLinkProviders from '@/api/me/oauth-links/getOAuthLinkProviders.ts';
import getOAuthLinks from '@/api/me/oauth-links/getOAuthLinks.ts';
import Button from '@/elements/buttons/Button.tsx';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import SelectableTable from '@/elements/data-display/SelectableTable.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import ContextMenu, { ContextMenuItem } from '@/elements/overlays/ContextMenu.tsx';
import Anchor from '@/elements/typography/Anchor.tsx';
import { ensureReauthentication } from '@/lib/auth/ensureReauthentication.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { dashboardOAuthLinkTableColumns } from '@/lib/tableColumns.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useTableSelection } from '@/plugins/selection/useTableSelection.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import OAuthLinkActionBar from './OAuthLinkActionBar.tsx';
import OAuthLinkRow from './OAuthLinkRow.tsx';
import { useOAuthLinkRemoval } from './useOAuthLinkRemoval.ts';

export default function DashboardOAuthLinks() {
  const { t, tReact } = useTranslations();
  const navigate = useNavigate();
  const toastAction = useToastAction();

  const { data: oAuthProviders = [] } = useResource({
    queryKey: queryKeys.user.oauthLinks.providers(),
    queryFn: getOAuthLinkProviders,
  });

  const {
    data: oauthLinks,
    tableProps,
    refetch,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.user.oauthLinks.all(),
    fetcher: (page, _search, perPage) => getOAuthLinks(page, perPage),
  });

  const selection = useTableSelection({ items: oauthLinks?.data });
  const { isLastLoginMethod } = useOAuthLinkRemoval(oauthLinks?.total ?? 0);

  const connectableProviders = oAuthProviders.filter(
    (provider) =>
      provider.userManageable && !oauthLinks?.data.some((link) => link.oauthProvider.uuid === provider.uuid),
  );

  const connectItems: ContextMenuItem[] = connectableProviders.map((provider) => ({
    type: 'action',
    icon: faFingerprint,
    label: t('pages.account.oauthLinks.button.connectTo', { provider: provider.name }),
    onClick: () =>
      toastAction.safe(ensureReauthentication('full')).then((confirmed) => {
        if (confirmed) window.location.replace(`/api/auth/oauth/redirect/${provider.uuid}`);
      }),
    disabled: !provider.linkViewable,
    tooltip: !provider.linkViewable ? t('pages.account.oauthLinks.tooltip.notLinkable', {}) : undefined,
    color: 'gray',
  }));

  return (
    <AccountContentContainer
      title={t('pages.account.oauthLinks.title', {})}
      contentRight={
        <ContextMenu items={connectItems}>
          {({ openMenu }) => (
            <ConditionalTooltip
              enabled={connectableProviders.length === 0}
              label={t('pages.account.oauthLinks.tooltip.nothingToConnect', {})}
            >
              <Button
                onClick={(e) => {
                  e.stopPropagation();
                  const rect = e.currentTarget.getBoundingClientRect();
                  openMenu(rect.left, rect.bottom);
                }}
                disabled={connectableProviders.length === 0}
                color='blue'
                rightSection={<FontAwesomeIcon icon={faChevronDown} />}
              >
                {t('pages.account.oauthLinks.button.connect', {})}
              </Button>
            </ConditionalTooltip>
          )}
        </ContextMenu>
      }
      registry={window.extensionContext.extensionRegistry.pages.dashboard.oauthLinks.container}
    >
      {isLastLoginMethod && (
        <Alert
          icon={faTriangleExclamation}
          title={t('pages.account.oauthLinks.alert.lastLoginMethod.title', {})}
          color='yellow'
          mb='md'
        >
          {tReact('pages.account.oauthLinks.alert.lastLoginMethod.description', {
            passwordLink: (
              <Anchor
                href='/account/security'
                inherit
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/account/security');
                }}
              >
                {t('pages.account.oauthLinks.alert.lastLoginMethod.passwordLink', {})}
              </Anchor>
            ),
          })}
        </Alert>
      )}

      <OAuthLinkActionBar selection={selection} totalOAuthLinks={oauthLinks?.total ?? 0} onFinished={refetch} />

      <SelectableTable
        selection={selection}
        columns={dashboardOAuthLinkTableColumns()}
        items={oauthLinks?.data}
        getKey={(link) => link.uuid}
        renderRow={(link, rowProps) => (
          <OAuthLinkRow oauthLink={link} isLastLoginMethod={isLastLoginMethod} {...rowProps} />
        )}
        {...tableProps}
      />
    </AccountContentContainer>
  );
}
