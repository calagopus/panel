import type { z } from 'zod';
import { MantineColor, Stat } from '@mantine/core';
import type { backupStatsByPeriodSchema } from '@/api/admin/stats/getBackupStats.ts';
import TitleCard from '@/elements/data-display/TitleCard.tsx';
import { bytesToString } from '@/lib/format/size.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

const PERIODS = ['allTime', 'today', 'week', 'month'] as const;
const METRICS = ['total', 'failed', 'successful', 'deleted', 'successfulSize', 'deletedSize'] as const;

type PeriodStats = z.infer<typeof backupStatsByPeriodSchema>[(typeof PERIODS)[number]];
type Metric = (typeof METRICS)[number];

function metricValue(stats: PeriodStats, metric: Metric): { value: number | string; color?: MantineColor } {
  switch (metric) {
    case 'total':
      return { value: stats.total };
    case 'failed':
      return { value: stats.failed, color: stats.failed > 0 ? 'red' : undefined };
    case 'successful':
      return { value: stats.successful };
    case 'deleted':
      return { value: stats.deleted };
    case 'successfulSize':
      return { value: bytesToString(stats.successfulBytes) };
    case 'deletedSize':
      return { value: bytesToString(stats.deletedBytes) };
  }
}

export default function BackupStatsPanel({ stats }: { stats: z.infer<typeof backupStatsByPeriodSchema> }) {
  const { t } = useTranslations();

  return (
    <div className='grid md:grid-cols-2 xl:grid-cols-4 gap-4'>
      {PERIODS.map((period) => {
        const periodLabel = t(`pages.admin.backupConfigurations.tabs.stats.page.periodLabel.${period}`, {});
        const periodStats = stats[period];

        return (
          <TitleCard
            key={period}
            title={t(`pages.admin.backupConfigurations.tabs.stats.page.period.${period}`, {})}
            className='min-w-0'
          >
            <div className='grid grid-cols-2 gap-x-4 gap-y-5'>
              {METRICS.map((metric) => {
                const { value, color } = metricValue(periodStats, metric);
                const isCount = metric !== 'successfulSize' && metric !== 'deletedSize';

                return (
                  <Stat
                    key={metric}
                    size='xs'
                    title={
                      isCount
                        ? t(`pages.admin.backupConfigurations.tabs.stats.page.stat.${metric}`, { period: periodLabel })
                        : undefined
                    }
                    label={t(`pages.admin.backupConfigurations.tabs.stats.page.metric.${metric}`, {})}
                    value={value}
                    color={color}
                    thousandSeparator
                  />
                );
              })}
            </div>
          </TitleCard>
        );
      })}
    </div>
  );
}
