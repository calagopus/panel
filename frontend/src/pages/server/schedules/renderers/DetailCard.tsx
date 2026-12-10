import type { ReactNode } from 'react';
import { Stat } from '@mantine/core';
import Card from '@/elements/data-display/Card.tsx';
import Icon, { type IconLike } from '@/elements/data-display/Icon.tsx';
import ThemeIcon from '@/elements/data-display/ThemeIcon.tsx';

interface DetailCardProps {
  icon: IconLike;
  label: string;
  value: ReactNode;
  color?: string;
}

export default function DetailCard({ icon, label, value, color = 'blue' }: DetailCardProps) {
  return (
    <Card className='flex-1'>
      <Stat size='xs' classNames={{ body: 'flex-1' }}>
        <Stat.Icon style={{ width: 'auto', height: 'auto' }}>
          <ThemeIcon size='xl' radius='md' color={color}>
            <Icon icon={icon} />
          </ThemeIcon>
        </Stat.Icon>
        <Stat.Label>{label}</Stat.Label>
        <Stat.Value>{value}</Stat.Value>
      </Stat>
    </Card>
  );
}
