import { faEgg, faRefresh } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import searchEggs, { adminEggWithNestSchema } from '@/api/admin/eggs/searchEggs.ts';
import Button from '@/elements/buttons/Button.tsx';
import { AdminCan } from '@/elements/Can.tsx';
import AdminSubContentContainer from '@/elements/containers/AdminSubContentContainer.tsx';
import Badge from '@/elements/data-display/Badge.tsx';
import { Pagination } from '@/elements/data-display/Table.tsx';
import EmptyState from '@/elements/feedback/EmptyState.tsx';
import ErrorState from '@/elements/feedback/ErrorState.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import { isEggUpdateAvailable } from '@/lib/domain/egg.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { EggCard } from './EggDetail.tsx';
import EggLibraryBrowser from './EggLibraryBrowser.tsx';
import InstalledEggDetail from './InstalledEggDetail.tsx';
import { useInstalledEggUpdate } from './useInstalledEggUpdate.ts';

function InstalledEggCard({
  item: { egg, nest },
  onOpen,
  onUpdated,
}: {
  item: z.infer<typeof adminEggWithNestSchema>;
  onOpen: () => void;
  onUpdated: () => void;
}) {
  const { t } = useTranslations();
  const { update, loading } = useInstalledEggUpdate(egg, nest, onUpdated);

  const updateAvailable = isEggUpdateAvailable(egg);

  return (
    <EggCard
      name={egg.name}
      author={egg.author}
      description={egg.description}
      onOpen={onOpen}
      badges={
        <>
          <Badge color='blue' variant='light' size='sm' radius='sm'>
            {nest.name}
          </Badge>
          {updateAvailable && (
            <Badge color='yellow' variant='light' size='sm' radius='sm'>
              {t('common.badge.updateAvailable', {})}
            </Badge>
          )}
          {!egg.eggRepositoryEgg && (
            <Badge color='gray' variant='light' size='sm' radius='sm'>
              {t('pages.admin.eggLibrary.badge.manual', {})}
            </Badge>
          )}
        </>
      }
      actions={
        updateAvailable && (
          <AdminCan action='eggs.update'>
            <Button leftSection={<FontAwesomeIcon icon={faRefresh} />} onClick={update} loading={loading}>
              {t('common.button.update', {})}
            </Button>
          </AdminCan>
        )
      }
    />
  );
}

export default function EggLibraryInstalled() {
  const { t } = useTranslations();
  const navigate = useNavigate();

  const { data, loading, error, search, debouncedSearch, setSearch, setPage, setPerPage, refetch } =
    useSearchablePaginatedTable({
      queryKey: queryKeys.admin.eggs.list(),
      fetcher: (page, search, perPage) => searchEggs(null, page, search, perPage),
    });

  const isEmpty = !loading && !error && !debouncedSearch && data?.total === 0;

  return (
    <AdminSubContentContainer
      title={t('pages.admin.eggLibrary.tabs.installed.page.title', {})}
      titleOrder={2}
      search={isEmpty ? undefined : search}
      setSearch={isEmpty ? undefined : setSearch}
    >
      {isEmpty ? (
        <EmptyState
          icon={faEgg}
          title={t('pages.admin.eggLibrary.tabs.installed.page.empty.title', {})}
          description={t('pages.admin.eggLibrary.tabs.installed.page.empty.description', {})}
        >
          <Button onClick={() => navigate('/admin/egg-library/available')}>
            {t('pages.admin.eggLibrary.tabs.installed.page.empty.button', {})}
          </Button>
        </EmptyState>
      ) : error ? (
        <ErrorState error={error} />
      ) : !data ? (
        <Spinner.Centered />
      ) : (
        <EggLibraryBrowser
          items={data.data}
          getKey={(item) => item.egg.uuid}
          renderCard={(item, open) => <InstalledEggCard item={item} onOpen={open} onUpdated={refetch} />}
          renderDetail={({ egg, nest }) => <InstalledEggDetail egg={egg} nest={nest} onUpdated={refetch} />}
          footer={<Pagination data={data} onPageSelect={setPage} onPerPageSelect={setPerPage} />}
        />
      )}
    </AdminSubContentContainer>
  );
}
