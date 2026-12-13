import { ReactNode } from 'react';
import RollingNumber from '@/elements/typography/RollingNumber.tsx';
import { formatMillisecondsToParts } from '@/lib/format/time.ts';

interface RollingDurationProps {
  milliseconds: number;
  short?: boolean;
  withSeconds?: boolean;
}

export default function RollingDuration({ milliseconds, short = true, withSeconds = true }: RollingDurationProps) {
  const segments: ReactNode[] = [];
  let digits = '';
  let separator: string | undefined;
  let unit: string | undefined;

  const flushNumber = () => {
    if (!digits) return;

    segments.push(
      <RollingNumber
        key={unit}
        value={Number(digits)}
        thousandSeparator={separator ?? false}
        animationDuration={400}
      />,
    );
    digits = '';
    separator = undefined;
  };

  for (const part of formatMillisecondsToParts(milliseconds, short, withSeconds)) {
    if (part.type === 'integer') {
      digits += part.value;
      unit = part.unit;
    } else if (part.type === 'group' && digits) {
      separator = part.value;
    } else {
      flushNumber();
      segments.push(part.value);
    }
  }
  flushNumber();

  return <span>{segments}</span>;
}
