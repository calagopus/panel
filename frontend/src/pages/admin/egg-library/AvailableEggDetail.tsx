import { faDownload } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { lazy } from 'react';
import { Link } from 'react-router';
import { z } from 'zod';
import Button from '@/elements/buttons/Button.tsx';
import { AdminCan } from '@/elements/Can.tsx';
import Badge from '@/elements/data-display/Badge.tsx';
import TableLink from '@/elements/data-display/TableLink.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import { isInstalledEggUpdateAvailable } from '@/lib/domain/egg.ts';
import { formatDateTime } from '@/lib/format/time.ts';
import { adminEggRepositoryCatalogEggSchema } from '@/lib/schemas/admin/eggRepositories.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import {
  EggDetailBanner,
  EggDetailColumns,
  EggDetailFacts,
  EggDetailHeader,
  EggDetailSection,
  EggDockerImages,
  EggStartupCommands,
} from './EggDetail.tsx';

const EggRepositoryEggReadme = lazy(
  () => import('@/pages/admin/egg-repositories/eggs/drawers/EggRepositoryEggReadme.tsx'),
);

export default function AvailableEggDetail({
  item,
  onInstall,
}: {
  item: z.infer<typeof adminEggRepositoryCatalogEggSchema>;
  onInstall: () => void;
}) {
  const { t } = useTranslations();
  const { egg, installedEggs } = item;

  return (
    <>
      {egg.banner && <EggDetailBanner src={egg.banner} alt={egg.exportedEgg.name} />}

      <div className='flex flex-col gap-6 p-5'>
        <EggDetailHeader
          name={egg.exportedEgg.name}
          subtitle={egg.exportedEgg.author}
          withIcon={!egg.banner}
          actions={
            <AdminCan action={['eggs.create', 'nests.read']}>
              <Button leftSection={<FontAwesomeIcon icon={faDownload} />} onClick={onInstall}>
                {t('common.button.install', {})}
              </Button>
            </AdminCan>
          }
        />

        <EggDetailColumns
          aside={
            <>
              <EggDetailFacts
                facts={[
                  [
                    t('pages.admin.eggLibrary.card.repository', {}),
                    <TableLink to={`/admin/egg-repositories/${egg.eggRepository.uuid}`}>
                      {egg.eggRepository.name}
                    </TableLink>,
                  ],
                  [t('pages.admin.eggLibrary.card.path', {}), <code className='font-mono text-xs'>{egg.path}</code>],
                  [t('common.table.columns.updated', {}), formatDateTime(egg.updated)],
                ]}
              />

              <EggDetailSection title={t('pages.admin.eggLibrary.detail.installations', {})}>
                {installedEggs.length === 0 ? (
                  <p className='text-sm text-(--mantine-color-dimmed)'>
                    {t('pages.admin.eggLibrary.detail.notInstalled', {})}
                  </p>
                ) : (
                  <div className='overflow-hidden rounded-md border border-(--mantine-color-default-border)'>
                    {installedEggs.map((installed) => {
                      const outdated = isInstalledEggUpdateAvailable(egg.hash, installed);

                      return (
                        <Link
                          key={installed.uuid}
                          to={`/admin/nests/${installed.nest.uuid}/eggs/${installed.uuid}`}
                          className='flex items-center justify-between gap-3 border-b border-(--mantine-color-default-border) px-3 py-2 transition-colors duration-100 last:border-b-0 hover:bg-(--mantine-color-default-hover)'
                        >
                          <div className='min-w-0'>
                            <p className='truncate text-sm'>{installed.name}</p>
                            <p className='truncate text-xs text-(--mantine-color-dimmed)'>{installed.nest.name}</p>
                          </div>
                          <Badge color={outdated ? 'yellow' : 'green'} variant='light' radius='sm' className='shrink-0'>
                            {outdated
                              ? t('common.badge.updateAvailable', {})
                              : t('pages.admin.eggLibrary.detail.upToDate', {})}
                          </Badge>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </EggDetailSection>

              <EggDockerImages dockerImages={egg.exportedEgg.dockerImages} />
              <EggStartupCommands startupCommands={egg.exportedEgg.startupCommands} />
            </>
          }
        >
          {egg.exportedEgg.description && (
            <p className='text-sm leading-relaxed whitespace-pre-line'>{egg.exportedEgg.description}</p>
          )}

          <EggDetailSection title={t('pages.admin.eggLibrary.button.readme', {})}>
            {egg.readme ? (
              <Spinner.Suspense className='py-12'>
                <EggRepositoryEggReadme readme={egg.readme} />
              </Spinner.Suspense>
            ) : (
              <p className='text-sm text-(--mantine-color-dimmed)'>
                {t('pages.admin.eggRepositories.tabs.eggs.page.drawer.noReadme', {})}
              </p>
            )}
          </EggDetailSection>
        </EggDetailColumns>
      </div>
    </>
  );
}
