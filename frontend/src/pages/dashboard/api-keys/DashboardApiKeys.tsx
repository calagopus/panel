import { faCode } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import getApiKeys from '@/api/me/api-keys/getApiKeys.ts';
import Button from '@/elements/buttons/Button.tsx';
import LimitButton from '@/elements/buttons/LimitButton.tsx';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import SelectableTable from '@/elements/data-display/SelectableTable.tsx';
import Group from '@/elements/layout/Group.tsx';
import Anchor from '@/elements/typography/Anchor.tsx';
import { isAdmin } from '@/lib/auth/permissions.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { dashboardApiKeyTableColumns } from '@/lib/tableColumns.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useUnfilteredTotal } from '@/plugins/resource/useUnfilteredTotal.ts';
import { useTableSelection } from '@/plugins/selection/useTableSelection.ts';
import { useAccountLimit } from '@/plugins/useAccountLimit.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import ApiKeyActionBar from './ApiKeyActionBar.tsx';
import ApiKeyRow from './ApiKeyRow.tsx';
import ApiKeyCreateOrUpdateModal from './modals/ApiKeyCreateOrUpdateModal.tsx';

export default function DashboardApiKeys() {
  const { t } = useTranslations();
  const modals = useModalState<'create'>();
  const { user } = useAuth();
  const apiDocsAccess = useGlobalStore((state) => state.settings.apiDocs.access);
  const canViewApiDocs = apiDocsAccess === 'admins' ? isAdmin(user) : apiDocsAccess !== 'disabled';

  const {
    data: apiKeys,
    tableProps,
    searchProps,
    invalidate,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.user.apiKeys.all(),
    fetcher: getApiKeys,
  });

  const selection = useTableSelection({ items: apiKeys?.data });
  const total = useUnfilteredTotal(queryKeys.user.apiKeys.all(), getApiKeys) ?? apiKeys?.total;
  const limit = useAccountLimit({ setting: 'maxApiKeyCount', total, itemKey: 'apiKey' });

  return (
    <AccountContentContainer
      title={t('pages.account.apiKeys.title', {})}
      subtitle={limit.subtitle}
      {...searchProps}
      contentRight={
        <Group>
          {canViewApiDocs && (
            <Anchor href='/api' target='_blank'>
              <Button variant='light' color='gray' leftSection={<FontAwesomeIcon icon={faCode} />}>
                {t('pages.account.apiKeys.button.apiDocumentation', {})}
              </Button>
            </Anchor>
          )}
          <LimitButton limit={limit} onClick={() => modals.open('create')}>
            {t('common.button.create', {})}
          </LimitButton>
        </Group>
      }
      registry={window.extensionContext.extensionRegistry.pages.dashboard.apiKeys.container}
    >
      <ApiKeyCreateOrUpdateModal {...modals.bind('create')} />

      <ApiKeyActionBar selection={selection} onFinished={invalidate} />

      <SelectableTable
        selection={selection}
        columns={dashboardApiKeyTableColumns()}
        items={apiKeys?.data}
        getKey={(apiKey) => apiKey.uuid}
        renderRow={(apiKey, rowProps) => <ApiKeyRow apiKey={apiKey} atLimit={limit.atLimit} {...rowProps} />}
        {...tableProps}
      />
    </AccountContentContainer>
  );
}
