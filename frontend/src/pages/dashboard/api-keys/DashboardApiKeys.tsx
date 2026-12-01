import { faCode } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import getApiKeys from '@/api/me/api-keys/getApiKeys.ts';
import Button from '@/elements/buttons/Button.tsx';
import LimitButton from '@/elements/buttons/LimitButton.tsx';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import SelectableTable from '@/elements/data-display/SelectableTable.tsx';
import Group from '@/elements/layout/Group.tsx';
import Anchor from '@/elements/typography/Anchor.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { dashboardApiKeyTableColumns } from '@/lib/tableColumns.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useTableSelection } from '@/plugins/selection/useTableSelection.ts';
import { useAccountLimit } from '@/plugins/useAccountLimit.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import ApiKeyActionBar from './ApiKeyActionBar.tsx';
import ApiKeyRow from './ApiKeyRow.tsx';
import ApiKeyCreateOrUpdateModal from './modals/ApiKeyCreateOrUpdateModal.tsx';
import ApiKeyTokenModal from './modals/ApiKeyTokenModal.tsx';

export default function DashboardApiKeys() {
  const { t } = useTranslations();
  const modals = useModalState<'create'>();
  const [createdToken, setCreatedToken] = useState<string | null>(null);

  const {
    data: apiKeys,
    tableProps,
    searchProps,
    refetch,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.user.apiKeys.all(),
    fetcher: getApiKeys,
  });

  const selection = useTableSelection({ items: apiKeys?.data });
  const limit = useAccountLimit({ setting: 'maxApiKeyCount', total: apiKeys?.total, itemKey: 'apiKey' });

  return (
    <AccountContentContainer
      title={t('pages.account.apiKeys.title', {})}
      subtitle={limit.subtitle}
      {...searchProps}
      contentRight={
        <Group>
          <Anchor href='/api' target='_blank'>
            <Button variant='light' color='gray' leftSection={<FontAwesomeIcon icon={faCode} />}>
              {t('pages.account.apiKeys.button.apiDocumentation', {})}
            </Button>
          </Anchor>
          <LimitButton limit={limit} onClick={() => modals.open('create')}>
            {t('common.button.create', {})}
          </LimitButton>
        </Group>
      }
      registry={window.extensionContext.extensionRegistry.pages.dashboard.apiKeys.container}
    >
      <ApiKeyCreateOrUpdateModal {...modals.bind('create')} onCreated={setCreatedToken} />
      <ApiKeyTokenModal token={createdToken} onClose={() => setCreatedToken(null)} />

      <ApiKeyActionBar selection={selection} onFinished={refetch} />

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
