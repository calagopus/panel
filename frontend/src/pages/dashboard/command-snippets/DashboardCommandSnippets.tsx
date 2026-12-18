import getCommandSnippets from '@/api/me/command-snippets/getCommandSnippets.ts';
import LimitButton from '@/elements/buttons/LimitButton.tsx';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import SelectableTable from '@/elements/data-display/SelectableTable.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { dashboardCommandSnippetTableColumns } from '@/lib/tableColumns.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useUnfilteredTotal } from '@/plugins/resource/useUnfilteredTotal.ts';
import { useTableSelection } from '@/plugins/selection/useTableSelection.ts';
import { useAccountLimit } from '@/plugins/useAccountLimit.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import CommandSnippetActionBar from './CommandSnippetActionBar.tsx';
import CommandSnippetRow from './CommandSnippetRow.tsx';
import CommandSnippetCreateOrUpdateModal from './modals/CommandSnippetCreateOrUpdateModal.tsx';

export default function DashboardCommandSnippets() {
  const { t } = useTranslations();
  const modals = useModalState<'create'>();

  const {
    data: commandSnippets,
    tableProps,
    searchProps,
    invalidate,
  } = useSearchablePaginatedTable({
    queryKey: queryKeys.user.commandSnippets.all(),
    fetcher: getCommandSnippets,
  });

  const selection = useTableSelection({ items: commandSnippets?.data });
  const total = useUnfilteredTotal(queryKeys.user.commandSnippets.all(), getCommandSnippets) ?? commandSnippets?.total;
  const limit = useAccountLimit({
    setting: 'maxCommandSnippetCount',
    total,
    itemKey: 'commandSnippet',
  });

  return (
    <AccountContentContainer
      title={t('pages.account.commandSnippets.title', {})}
      subtitle={limit.subtitle}
      {...searchProps}
      contentRight={
        <LimitButton limit={limit} onClick={() => modals.open('create')}>
          {t('common.button.create', {})}
        </LimitButton>
      }
      registry={window.extensionContext.extensionRegistry.pages.dashboard.commandSnippets.container}
    >
      <CommandSnippetCreateOrUpdateModal {...modals.bind('create')} />

      <CommandSnippetActionBar selection={selection} onFinished={invalidate} />

      <SelectableTable
        selection={selection}
        columns={dashboardCommandSnippetTableColumns()}
        items={commandSnippets?.data}
        getKey={(snippet) => snippet.uuid}
        renderRow={(snippet, rowProps) => (
          <CommandSnippetRow commandSnippet={snippet} atLimit={limit.atLimit} {...rowProps} />
        )}
        {...tableProps}
      />
    </AccountContentContainer>
  );
}
