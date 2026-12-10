import { faDownload } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import getAllEggRepositoryEggs from '@/api/admin/egg-repositories/eggs/getAllEggRepositoryEggs.ts';
import Button from '@/elements/buttons/Button.tsx';
import { AdminCan } from '@/elements/Can.tsx';
import AdminSubContentContainer from '@/elements/containers/AdminSubContentContainer.tsx';
import Badge from '@/elements/data-display/Badge.tsx';
import { Pagination } from '@/elements/data-display/Table.tsx';
import EmptyState from '@/elements/feedback/EmptyState.tsx';
import ErrorState from '@/elements/feedback/ErrorState.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import { isInstalledEggUpdateAvailable } from '@/lib/domain/egg.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { adminEggRepositoryCatalogEggSchema } from '@/lib/schemas/admin/eggRepositories.ts';
import EggRepositoryEggInstallModal from '@/pages/admin/egg-repositories/eggs/modals/EggRepositoryEggInstallModal.tsx';
import { useSearchablePaginatedTable } from '@/plugins/resource/useSearchablePaginatedTable.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import AvailableEggDetail from './AvailableEggDetail.tsx';
import { EggCard } from './EggDetail.tsx';
import EggLibraryBrowser from './EggLibraryBrowser.tsx';

type CatalogEgg = z.infer<typeof adminEggRepositoryCatalogEggSchema>;

function AvailableEggStatus({ item }: { item: CatalogEgg }) {
  const { t } = useTranslations();

  if (item.installedEggs.some((installed) => isInstalledEggUpdateAvailable(item.egg.hash, installed))) {
    return (
      <Badge color='yellow' variant='light' size='sm' radius='sm'>
        {t('common.badge.updateAvailable', {})}
      </Badge>
    );
  }

  if (item.installedEggs.length > 0) {
    return (
      <Badge color='green' variant='light' size='sm' radius='sm'>
        {t('common.badge.installed', {})}
      </Badge>
    );
  }

  return null;
}

export default function EggLibraryAvailable() {
  const { t } = useTranslations();
  const navigate = useNavigate();

  const [installItem, setInstallItem] = useState<CatalogEgg | null>(null);
  const [installOpen, setInstallOpen] = useState(false);

  const install = (item: CatalogEgg) => {
    setInstallItem(item);
    setInstallOpen(true);
  };

  const { data, loading, error, search, debouncedSearch, setSearch, setPage, setPerPage, refetch } =
    useSearchablePaginatedTable({
      queryKey: queryKeys.admin.eggRepositories.eggsUnscoped(),
      fetcher: (page, search, perPage) => getAllEggRepositoryEggs(page, search, perPage),
    });

  const isEmpty = !loading && !error && !debouncedSearch && data?.total === 0;

  return (
    <AdminSubContentContainer
      title={t('pages.admin.eggLibrary.tabs.available.page.title', {})}
      titleOrder={2}
      search={isEmpty ? undefined : search}
      setSearch={isEmpty ? undefined : setSearch}
    >
      <EggRepositoryEggInstallModal
        eggRepository={installItem?.egg.eggRepository ?? null}
        eggs={installItem ? [installItem.egg] : []}
        opened={installOpen}
        onClose={() => setInstallOpen(false)}
        onInstalled={refetch}
      />

      {isEmpty ? (
        <EmptyState
          icon={faDownload}
          title={t('pages.admin.eggLibrary.tabs.available.page.empty.title', {})}
          description={t('pages.admin.eggLibrary.tabs.available.page.empty.description', {})}
        >
          <Button onClick={() => navigate('/admin/egg-repositories')}>
            {t('pages.admin.eggLibrary.tabs.available.page.empty.button', {})}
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
          renderCard={(item, open) => (
            <EggCard
              banner={item.egg.banner}
              name={item.egg.exportedEgg.name}
              author={item.egg.exportedEgg.author}
              description={item.egg.exportedEgg.description}
              onOpen={open}
              badges={
                <>
                  <Badge color='blue' variant='light' size='sm' radius='sm'>
                    {item.egg.eggRepository.name}
                  </Badge>
                  <AvailableEggStatus item={item} />
                </>
              }
              actions={
                <AdminCan action={['eggs.create', 'nests.read']}>
                  <Button leftSection={<FontAwesomeIcon icon={faDownload} />} onClick={() => install(item)}>
                    {t('common.button.install', {})}
                  </Button>
                </AdminCan>
              }
            />
          )}
          renderDetail={(item) => <AvailableEggDetail item={item} onInstall={() => install(item)} />}
          footer={<Pagination data={data} onPageSelect={setPage} onPerPageSelect={setPerPage} />}
        />
      )}
    </AdminSubContentContainer>
  );
}
