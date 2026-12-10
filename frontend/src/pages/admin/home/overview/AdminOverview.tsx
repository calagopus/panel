import {
  faArchive,
  faArrowRightLong,
  faBan,
  faBolt,
  faChartBar,
  faCheck,
  faCircleCheck,
  faCircleInfo,
  faCircleQuestion,
  faCircleXmark,
  faComputer,
  faCrow,
  faDatabase,
  faEarth,
  faEgg,
  faMemory,
  faMicrochip,
  faScroll,
  faServer,
  faStethoscope,
  faStopwatch,
  faUsers,
  IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Fragment } from 'react';
import getBackupStats from '@/api/admin/stats/getBackupStats.ts';
import getGeneralStats from '@/api/admin/stats/getGeneralStats.ts';
import getOverview, { AdminSystemOverview } from '@/api/admin/system/getOverview.ts';
import { AdminCan } from '@/elements/Can.tsx';
import StatCard from '@/elements/data-display/StatCard.tsx';
import TitleCard from '@/elements/data-display/TitleCard.tsx';
import ExtensionSlot from '@/elements/ExtensionSlot.tsx';
import ResourceView from '@/elements/ResourceView.tsx';
import Text from '@/elements/typography/Text.tsx';
import { bytesToString } from '@/lib/format/size.ts';
import { formatNanoseconds } from '@/lib/format/time.ts';
import { percentString } from '@/lib/format/usage.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useResource } from '@/plugins/resource/useResource.ts';
import { useAdminCan, useAdminPermissions } from '@/plugins/usePermissions.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import BackupStatsPanel from '../../backup-configurations/BackupStatsPanel.tsx';
import ExtensionBuildFailedAlert from '../ExtensionBuildFailedAlert.tsx';
import PanelUpdateAlert from '../PanelUpdateAlert.tsx';

export default function AdminOverview() {
  const { t } = useTranslations();
  const canReadStats = useAdminCan('stats.read');
  const [canUsers, canServers, canLocations, canNodes, canNests, canDatabaseHosts, canBackupConfigurations, canRoles] =
    useAdminPermissions([
      'users.*',
      'servers.*',
      'locations.*',
      'nodes.*',
      'nests.*',
      'database-hosts.*',
      'backup-configurations.*',
      'roles.*',
    ]);

  const systemOverview = useResource({
    queryKey: queryKeys.admin.system.overview(),
    queryFn: getOverview,
    enabled: canReadStats,
  });
  const generalStats = useResource({
    queryKey: queryKeys.admin.stats.general(),
    queryFn: getGeneralStats,
    enabled: canReadStats,
  });
  const backupStats = useResource({
    queryKey: queryKeys.admin.stats.backups(),
    queryFn: getBackupStats,
    enabled: canReadStats,
  });

  const containerTypeMeta = (type: AdminSystemOverview['containerType']): { label: string; icon: IconDefinition } => {
    switch (type) {
      case 'unknown':
        return { label: t('common.unknown', {}), icon: faCircleQuestion };
      case 'none':
        return { label: t('pages.admin.home.tabs.overview.page.enum.containerType.none', {}), icon: faBan };
      case 'official':
        return { label: t('pages.admin.home.tabs.overview.page.enum.containerType.official', {}), icon: faCheck };
      case 'official_aio':
        return { label: t('pages.admin.home.tabs.overview.page.enum.containerType.officialAio', {}), icon: faCheck };
      case 'official_heavy':
        return { label: t('pages.admin.home.tabs.overview.page.enum.containerType.officialHeavy', {}), icon: faCheck };
      case 'official_heavy_aio':
        return {
          label: t('pages.admin.home.tabs.overview.page.enum.containerType.officialHeavyAio', {}),
          icon: faCheck,
        };
      default:
        return { label: t('common.unknown', {}), icon: faCircleQuestion };
    }
  };

  return (
    <>
      <PanelUpdateAlert />
      <ExtensionBuildFailedAlert />

      <ExtensionSlot
        components={window.extensionContext.extensionRegistry.pages.admin.home.overview.cards.prependedComponents}
        name='overview-prepended'
      />

      <AdminCan
        action='stats.read'
        renderOnCant={
          <Text>
            {t('pages.admin.home.tabs.overview.page.permissionDenied', {})} <FontAwesomeIcon icon={faArrowRightLong} />{' '}
            <FontAwesomeIcon icon={faCrow} />
          </Text>
        }
      >
        <TitleCard title={t('pages.admin.home.tabs.overview.page.card.systemOverview', {})} icon={faStethoscope}>
          <ResourceView resource={systemOverview}>
            {(overview) => {
              const container = containerTypeMeta(overview.containerType);
              const breakdown = [
                {
                  label: t('pages.admin.home.tabs.overview.page.system.cacheBreakdown.localHits', {}),
                  bucket: overview.cache.localHits,
                },
                {
                  label: t('pages.admin.home.tabs.overview.page.system.cacheBreakdown.remoteHits', {}),
                  bucket: overview.cache.remoteHits,
                },
                {
                  label: t('pages.admin.home.tabs.overview.page.system.cacheBreakdown.coalescedWaits', {}),
                  bucket: overview.cache.coalescedWaits,
                },
                {
                  label: t('pages.admin.home.tabs.overview.page.system.cacheBreakdown.misses', {}),
                  bucket: {
                    calls: overview.cache.totalMisses,
                    averageLatencyNs: overview.cache.averageMissLatencyNs,
                  },
                },
              ];
              const averageLatency = (calls: number, latencyNs: number) =>
                calls === 0
                  ? null
                  : t('pages.admin.home.tabs.overview.page.system.cacheAverageLatency', {
                      latency: formatNanoseconds(latencyNs),
                    });

              return (
                <>
                  <div className='grid grid-cols-2 xl:grid-cols-4 gap-4'>
                    <StatCard
                      className='col-span-2'
                      icon={faMicrochip}
                      value={overview.cpu.brand}
                      label={t('common.stat.cpu', {})}
                    />
                    <StatCard
                      className='col-span-2'
                      icon={faMemory}
                      value={bytesToString(overview.memory.usedBytes)}
                      limit={bytesToString(overview.memory.totalBytes)}
                      details={`${percentString(overview.memory.usedBytes, overview.memory.totalBytes)}%`}
                      progress={overview.memory.usedBytes}
                      total={overview.memory.totalBytes}
                      label={t('pages.admin.home.tabs.overview.page.system.memoryUsage', {
                        process: bytesToString(overview.memory.usedBytesProcess),
                      })}
                    />
                  </div>

                  <div className='grid md:grid-cols-2 xl:grid-cols-4 gap-4 mt-4'>
                    <StatCard
                      icon={faServer}
                      value={overview.kernelVersion}
                      label={t('pages.admin.home.tabs.overview.page.system.kernelVersion', {
                        architecture: overview.architecture,
                      })}
                    />
                    <StatCard
                      icon={container.icon}
                      value={container.label}
                      label={t('pages.admin.home.tabs.overview.page.system.containerType', {})}
                    />
                    <StatCard
                      icon={faDatabase}
                      value={`PostgreSQL ${overview.database.version}`}
                      label={t('pages.admin.home.tabs.overview.page.system.databaseVersion', {
                        size: bytesToString(overview.database.sizeBytes),
                      })}
                    />
                    <StatCard
                      icon={faDatabase}
                      value={overview.cache.version}
                      label={t('pages.admin.home.tabs.overview.page.system.cacheVersion', {})}
                    />
                  </div>

                  <div className='grid md:grid-cols-2 xl:grid-cols-4 gap-4 mt-4'>
                    <StatCard
                      icon={faBolt}
                      value={overview.cache.totalCalls}
                      label={t('pages.admin.home.tabs.overview.page.system.cacheCalls', {})}
                      popoverIcon={faCircleInfo}
                      popover={
                        <div className='grid grid-cols-[1fr_auto_auto] gap-x-4'>
                          <Text size='sm' fw={700}>
                            {t('pages.admin.home.tabs.overview.page.system.cacheBreakdown.title', {})}
                          </Text>
                          <Text size='sm' fw={700} ta='right'>
                            {t('pages.admin.home.tabs.overview.page.system.cacheBreakdown.calls', {})}
                          </Text>
                          <Text size='sm' fw={700} ta='right'>
                            {t('pages.admin.home.tabs.overview.page.system.cacheBreakdown.averageLatency', {})}
                          </Text>
                          {breakdown.map((row) => (
                            <Fragment key={row.label}>
                              <Text size='sm' c='dimmed'>
                                {row.label}
                              </Text>
                              <Text size='sm' ta='right'>
                                {row.bucket.calls.toString()}
                              </Text>
                              <Text size='sm' ta='right'>
                                {row.bucket.calls === 0 ? '' : formatNanoseconds(row.bucket.averageLatencyNs)}
                              </Text>
                            </Fragment>
                          ))}
                        </div>
                      }
                    />
                    <StatCard
                      icon={faCircleCheck}
                      value={overview.cache.totalHits}
                      label={t('pages.admin.home.tabs.overview.page.system.cacheHits', {
                        percent: percentString(overview.cache.totalHits, overview.cache.totalCalls),
                      })}
                      details={averageLatency(overview.cache.totalHits, overview.cache.averageHitLatencyNs)}
                    />
                    <StatCard
                      icon={faCircleXmark}
                      value={overview.cache.totalMisses}
                      label={t('pages.admin.home.tabs.overview.page.system.cacheMisses', {
                        percent: percentString(overview.cache.totalMisses, overview.cache.totalCalls),
                      })}
                      details={averageLatency(overview.cache.totalMisses, overview.cache.averageMissLatencyNs)}
                    />
                    <StatCard
                      icon={faStopwatch}
                      value={formatNanoseconds(overview.cache.maxCallLatencyNs)}
                      label={t('pages.admin.home.tabs.overview.page.system.slowestCachedCall', {})}
                    />
                  </div>
                </>
              );
            }}
          </ResourceView>
        </TitleCard>

        <TitleCard
          title={t('pages.admin.home.tabs.overview.page.card.generalStatistics', {})}
          icon={faChartBar}
          className='mt-4'
        >
          <ResourceView resource={generalStats}>
            {(stats) => {
              const items: { icon: IconDefinition; value: number; label: string; to: string | null }[] = [
                {
                  icon: faUsers,
                  value: stats.users,
                  label: t('pages.admin.home.tabs.overview.page.stats.users', {}),
                  to: canUsers ? '/admin/users' : null,
                },
                {
                  icon: faComputer,
                  value: stats.servers,
                  label: t('pages.admin.home.tabs.overview.page.stats.servers', {}),
                  to: canServers ? '/admin/servers' : null,
                },
                {
                  icon: faEarth,
                  value: stats.locations,
                  label: t('pages.admin.home.tabs.overview.page.stats.locations', {}),
                  to: canLocations ? '/admin/locations' : null,
                },
                {
                  icon: faServer,
                  value: stats.nodes,
                  label: t('pages.admin.home.tabs.overview.page.stats.nodes', {}),
                  to: canNodes ? '/admin/nodes' : null,
                },
                {
                  icon: faEgg,
                  value: stats.nestEggs,
                  label: t('pages.admin.home.tabs.overview.page.stats.nestEggs', {}),
                  to: canNests ? '/admin/nests' : null,
                },
                {
                  icon: faDatabase,
                  value: stats.databaseHosts,
                  label: t('pages.admin.home.tabs.overview.page.stats.databaseHosts', {}),
                  to: canDatabaseHosts ? '/admin/database-hosts' : null,
                },
                {
                  icon: faArchive,
                  value: stats.backupConfigurations,
                  label: t('pages.admin.home.tabs.overview.page.stats.backupConfigurations', {}),
                  to: canBackupConfigurations ? '/admin/backup-configurations' : null,
                },
                {
                  icon: faScroll,
                  value: stats.roles,
                  label: t('pages.admin.home.tabs.overview.page.stats.roles', {}),
                  to: canRoles ? '/admin/roles' : null,
                },
              ];

              return (
                <div className='grid md:grid-cols-2 xl:grid-cols-4 gap-4'>
                  {items.map((item) => (
                    <StatCard
                      key={item.label}
                      icon={item.icon}
                      value={item.value}
                      label={item.label}
                      to={item.to ?? undefined}
                    />
                  ))}
                </div>
              );
            }}
          </ResourceView>
        </TitleCard>

        <TitleCard
          title={t('pages.admin.home.tabs.overview.page.card.backupStatistics', {})}
          icon={faArchive}
          className='mt-4'
        >
          <ResourceView resource={backupStats}>{(stats) => <BackupStatsPanel stats={stats} />}</ResourceView>
        </TitleCard>
      </AdminCan>

      <ExtensionSlot
        components={window.extensionContext.extensionRegistry.pages.admin.home.overview.cards.appendedComponents}
        name='overview-appended'
      />
    </>
  );
}
