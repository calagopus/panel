import { faCog } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Popover, Stat } from '@mantine/core';
import classNames from 'classnames';
import { ReactNode } from 'react';
import { SeriesKey } from '@/elements/charts/ChartLegend.tsx';
import Card from '@/elements/data-display/Card.tsx';
import Icon, { type IconLike } from '@/elements/data-display/Icon.tsx';
import StatTileValue from '@/elements/data-display/StatTileValue.tsx';
import ScrollingText from '@/elements/ScrollingText.tsx';
import Text from '@/elements/typography/Text.tsx';
import { StreamChartSeries } from '@/lib/chart.ts';
import { usageColor } from '@/lib/format/usage.ts';

export interface MetricTileRow {
  series: StreamChartSeries;
  label?: ReactNode;
  value: string;
  limit?: string | null;
  details?: string | null;
  progress?: number | null;
  total?: number | null;
}

export default function MetricTile({
  icon,
  label,
  order,
  className,
  value,
  limit,
  rows,
  progress,
  total,
  loading,
  action,
  popover,
  chart,
  overlayIcon,
  overlayLabel,
}: {
  icon: IconLike;
  label: string;
  order?: number;
  className?: string;
  value?: ReactNode;
  limit?: string | null;
  rows?: MetricTileRow[] | null;
  progress?: number | null;
  total?: number | null;
  loading?: boolean;
  action?: ReactNode;
  popover?: ReactNode;
  chart?: ReactNode;
  overlayIcon?: ReactNode;
  overlayLabel?: string;
}) {
  const shownProgress = loading ? null : progress;

  return (
    <Card
      padding={0}
      className={classNames('flex min-w-0 flex-col', className)}
      style={{ order }}
      progress={shownProgress}
      total={total}
      progressColor={usageColor(shownProgress, total)}
      progressMargin={chart && !overlayLabel ? 0 : 'md'}
    >
      <Stat
        size='xs'
        aria-busy={loading || undefined}
        className={classNames('px-4 pt-3', !chart && !overlayLabel && 'pb-3')}
        classNames={{ body: 'flex-1' }}
      >
        <Stat.Label className='flex min-w-0 items-center'>
          <span className='mr-2 flex shrink-0 items-center'>
            <Icon icon={icon} />
          </span>
          <ScrollingText>{label}</ScrollingText>
          {action && <span className='ml-1 flex shrink-0 items-center'>{action}</span>}
          {popover && (
            <Popover position='bottom' withArrow shadow='md'>
              <Popover.Target>
                <button
                  type='button'
                  className='ml-1 inline-flex shrink-0 cursor-pointer p-1 hover:text-(--mantine-color-text)'
                >
                  <FontAwesomeIcon icon={faCog} size='sm' />
                </button>
              </Popover.Target>
              <Popover.Dropdown>{popover}</Popover.Dropdown>
            </Popover>
          )}
        </Stat.Label>
        {(loading || (value !== undefined && value !== null)) && (
          <Stat.Value suffix={limit && !loading ? `/ ${limit}` : undefined}>
            <StatTileValue value={value} loading={loading} />
          </Stat.Value>
        )}
        {!loading &&
          rows?.map((row) => (
            <div key={row.series.key} className='flex gap-1.5'>
              <span className='flex h-5 shrink-0 items-center'>
                <SeriesKey entry={row.series} />
              </span>
              <div className='flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3'>
                <span className='text-sm whitespace-nowrap'>
                  <span className='text-(--mantine-color-dimmed)'>{row.label ?? row.series.label}</span>{' '}
                  <Text
                    component='span'
                    inherit
                    fw={700}
                    c={usageColor(row.progress, row.total)}
                    className='tabular-nums'
                  >
                    {row.value}
                  </Text>
                  {row.limit && <span className='text-xs text-(--mantine-color-dimmed)'> / {row.limit}</span>}
                </span>
                {row.details && (
                  <span className='text-xs whitespace-nowrap text-(--mantine-color-dimmed) tabular-nums'>
                    {row.details}
                  </span>
                )}
              </div>
            </div>
          ))}
      </Stat>
      {overlayLabel ? (
        <div className='flex min-h-28 flex-1 flex-col items-center justify-center gap-2 px-4 py-3 text-center text-(--mantine-color-dimmed) xl:min-h-8'>
          {overlayIcon}
          <span className='text-sm'>{overlayLabel}</span>
        </div>
      ) : (
        chart && (
          <div className='relative mt-2 min-h-16 flex-1 xl:min-h-8'>
            <div className='absolute inset-0'>{chart}</div>
          </div>
        )
      )}
    </Card>
  );
}
