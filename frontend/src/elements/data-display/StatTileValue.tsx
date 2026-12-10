import { NumberFormatter, Skeleton } from '@mantine/core';
import { ReactNode } from 'react';
import ScrollingText from '@/elements/ScrollingText.tsx';

export default function StatTileValue({ value, loading }: { value: ReactNode; loading?: boolean }) {
  if (loading) {
    return (
      <Skeleton width='3.5em' flex='none'>
        <span aria-hidden='true'>0000</span>
      </Skeleton>
    );
  }

  return (
    <ScrollingText>
      {typeof value === 'number' ? <NumberFormatter value={value} thousandSeparator /> : value}
    </ScrollingText>
  );
}
