import { faDownload } from '@fortawesome/free-solid-svg-icons';
import getSshKeys from '@/api/me/ssh-keys/getSshKeys.ts';
import LimitButton from '@/elements/buttons/LimitButton.tsx';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import SelectableTable from '@/elements/data-display/SelectableTable.tsx';
import Group from '@/elements/layout/Group.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { dashboardSshKeyTableColumns } from '@/lib/tableColumns.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useUnfilteredTotal } from '@/plugins/resource/useUnfilteredTotal.ts';
import { useTableSelection } from '@/plugins/selection/useTableSelection.ts';
import { useAccountLimit } from '@/plugins/useAccountLimit.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import SshKeyCreateModal from './modals/SshKeyCreateModal.tsx';
import SshKeyImportModal from './modals/SshKeyImportModal.tsx';
import SshKeyActionBar from './SshKeyActionBar.tsx';
import SshKeyRow from './SshKeyRow.tsx';

export default function DashboardSshKeys() {
  const { t } = useTranslations();
  const modals = useModalState<'create' | 'import'>();

  const {
    data: sshKeys,
    tableProps,
    searchProps,
    invalidate,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.user.sshKeys.all(),
    fetcher: getSshKeys,
  });

  const selection = useTableSelection({ items: sshKeys?.data });
  const total = useUnfilteredTotal(queryKeys.user.sshKeys.all(), getSshKeys) ?? sshKeys?.total;
  const limit = useAccountLimit({ setting: 'maxSshKeyCount', total, itemKey: 'sshKey' });

  return (
    <AccountContentContainer
      title={t('pages.account.sshKeys.title', {})}
      subtitle={limit.subtitle}
      {...searchProps}
      contentRight={
        <Group>
          <LimitButton limit={limit} icon={faDownload} onClick={() => modals.open('import')}>
            {t('common.button.import', {})}
          </LimitButton>
          <LimitButton limit={limit} onClick={() => modals.open('create')}>
            {t('common.button.create', {})}
          </LimitButton>
        </Group>
      }
      registry={window.extensionContext.extensionRegistry.pages.dashboard.sshKeys.container}
    >
      <SshKeyCreateModal {...modals.bind('create')} />
      <SshKeyImportModal {...modals.bind('import')} />

      <SshKeyActionBar selection={selection} onFinished={invalidate} />

      <SelectableTable
        selection={selection}
        columns={dashboardSshKeyTableColumns()}
        items={sshKeys?.data}
        getKey={(sshKey) => sshKey.uuid}
        renderRow={(sshKey, rowProps) => <SshKeyRow sshKey={sshKey} {...rowProps} />}
        {...tableProps}
      />
    </AccountContentContainer>
  );
}
