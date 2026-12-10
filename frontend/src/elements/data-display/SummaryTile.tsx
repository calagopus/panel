import { Stat } from '@mantine/core';
import classNames from 'classnames';
import { ReactNode } from 'react';
import Card from '@/elements/data-display/Card.tsx';
import Icon, { type IconLike } from '@/elements/data-display/Icon.tsx';
import StatTileValue from '@/elements/data-display/StatTileValue.tsx';
import ScrollingText from '@/elements/ScrollingText.tsx';

export interface SummaryTileRow {
  key: string;
  label: ReactNode;
  value: ReactNode;
}

export default function SummaryTile({
  icon,
  label,
  value,
  caption,
  rows,
  loading,
  order,
  className,
}: {
  icon: IconLike;
  label: string;
  value: ReactNode;
  caption?: string | null;
  rows?: SummaryTileRow[] | null;
  loading?: boolean;
  order?: number;
  className?: string;
}) {
  return (
    <Card padding={0} className={classNames('flex h-full min-w-0 flex-col', className)} style={{ order }}>
      <Stat
        size='xs'
        aria-busy={loading || undefined}
        className='flex-1 items-start! px-4 py-3'
        classNames={{ body: 'flex-1' }}
      >
        <Stat.Label className='flex min-w-0 items-center'>
          <span className='mr-2 flex shrink-0 items-center'>
            <Icon icon={icon} />
          </span>
          <ScrollingText>{label}</ScrollingText>
        </Stat.Label>
        <Stat.Value suffix={caption && !loading ? caption : undefined}>
          <StatTileValue value={value} loading={loading} />
        </Stat.Value>
        {!loading && rows && rows.length > 0 && (
          <div className='mt-1 flex flex-col gap-0.5 border-t border-(--mantine-color-default-border) pt-2'>
            {rows.map((row) => (
              <div key={row.key} className='flex items-baseline justify-between gap-3 text-sm'>
                <span className='flex min-w-0 items-center gap-1.5 truncate text-(--mantine-color-dimmed)'>
                  {row.label}
                </span>
                <span className='shrink-0 font-semibold whitespace-nowrap tabular-nums'>{row.value}</span>
              </div>
            ))}
          </div>
        )}
      </Stat>
    </Card>
  );
}
