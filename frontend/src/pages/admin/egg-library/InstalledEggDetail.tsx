import { faArrowUpRightFromSquare, faRefresh } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Link } from 'react-router';
import { z } from 'zod';
import Button from '@/elements/buttons/Button.tsx';
import { AdminCan } from '@/elements/Can.tsx';
import Badge from '@/elements/data-display/Badge.tsx';
import TableLink from '@/elements/data-display/TableLink.tsx';
import { isEggUpdateAvailable } from '@/lib/domain/egg.ts';
import { formatDateTime } from '@/lib/format/time.ts';
import { adminEggSchema } from '@/lib/schemas/admin/eggs.ts';
import { adminNestSchema } from '@/lib/schemas/admin/nests.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import {
  EggDetailColumns,
  EggDetailFacts,
  EggDetailHeader,
  EggDetailSection,
  EggDockerImages,
  EggStartupCommands,
} from './EggDetail.tsx';
import { useInstalledEggUpdate } from './useInstalledEggUpdate.ts';

export default function InstalledEggDetail({
  egg,
  nest,
  onUpdated,
}: {
  egg: z.infer<typeof adminEggSchema>;
  nest: z.infer<typeof adminNestSchema>;
  onUpdated: () => void;
}) {
  const { t } = useTranslations();
  const { update: doUpdate, loading } = useInstalledEggUpdate(egg, nest, onUpdated);

  const updateAvailable = isEggUpdateAvailable(egg);

  return (
    <div className='flex flex-col gap-6 p-5'>
      <EggDetailHeader
        name={egg.name}
        subtitle={egg.author}
        withIcon
        actions={
          <>
            {updateAvailable && (
              <AdminCan action='eggs.update'>
                <Button leftSection={<FontAwesomeIcon icon={faRefresh} />} onClick={doUpdate} loading={loading}>
                  {t('common.button.update', {})}
                </Button>
              </AdminCan>
            )}
            <Link to={`/admin/nests/${nest.uuid}/eggs/${egg.uuid}`}>
              <Button
                variant={updateAvailable ? 'default' : 'filled'}
                leftSection={<FontAwesomeIcon icon={faArrowUpRightFromSquare} />}
              >
                {t('pages.admin.eggLibrary.button.open', {})}
              </Button>
            </Link>
          </>
        }
      >
        {(updateAvailable || !egg.eggRepositoryEgg) && (
          <div className='flex flex-wrap gap-1.5'>
            {updateAvailable && (
              <Badge color='yellow' variant='light' radius='sm'>
                {t('common.badge.updateAvailable', {})}
              </Badge>
            )}
            {!egg.eggRepositoryEgg && (
              <Badge color='gray' variant='light' radius='sm'>
                {t('pages.admin.eggLibrary.badge.manual', {})}
              </Badge>
            )}
          </div>
        )}
      </EggDetailHeader>

      <EggDetailColumns
        aside={
          <>
            <EggDetailFacts
              facts={[
                [t('common.form.nest', {}), <TableLink to={`/admin/nests/${nest.uuid}`}>{nest.name}</TableLink>],
                [
                  t('pages.admin.eggLibrary.card.repository', {}),
                  egg.eggRepositoryEgg ? (
                    <TableLink to={`/admin/egg-repositories/${egg.eggRepositoryEgg.eggRepository.uuid}`}>
                      {egg.eggRepositoryEgg.eggRepository.name}
                    </TableLink>
                  ) : (
                    <span className='text-(--mantine-color-dimmed)'>
                      {t('pages.admin.eggLibrary.badge.manual', {})}
                    </span>
                  ),
                ],
                [t('common.table.columns.created', {}), formatDateTime(egg.created)],
              ]}
            />

            {egg.features.length > 0 && (
              <EggDetailSection title={t('pages.admin.eggLibrary.card.features', {})}>
                <div className='flex flex-wrap gap-1.5'>
                  {egg.features.map((feature) => (
                    <Badge key={feature} color='gray' variant='light' radius='sm'>
                      {feature}
                    </Badge>
                  ))}
                </div>
              </EggDetailSection>
            )}

            <EggDockerImages dockerImages={egg.dockerImages} />
          </>
        }
      >
        <p className='text-sm leading-relaxed whitespace-pre-line'>
          {egg.description || (
            <span className='text-(--mantine-color-dimmed)'>
              {t('pages.admin.eggLibrary.detail.noDescription', {})}
            </span>
          )}
        </p>

        <EggStartupCommands startupCommands={egg.startupCommands} />
      </EggDetailColumns>
    </div>
  );
}
