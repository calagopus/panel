import { faCog } from '@fortawesome/free-solid-svg-icons';
import { MantineColor, Popover, Stat } from '@mantine/core';
import classNames from 'classnames';
import { ReactNode } from 'react';
import { Link } from 'react-router';
import Button from '@/elements/buttons/Button.tsx';
import CopyOnClick from '@/elements/CopyOnClick.tsx';
import Card from '@/elements/data-display/Card.tsx';
import Icon, { type IconLike } from '@/elements/data-display/Icon.tsx';
import StatTileValue from '@/elements/data-display/StatTileValue.tsx';
import ThemeIcon from '@/elements/data-display/ThemeIcon.tsx';
import ScrollingText from '@/elements/ScrollingText.tsx';
import RedactedText from '@/elements/typography/RedactedText.tsx';
import { usageColor } from '@/lib/format/usage.ts';

export default function StatCard({
  icon,
  label,
  value,
  order,
  className,
  copyOnClick,
  popover,
  popoverIcon = faCog,
  limit,
  details,
  progress,
  total,
  valueColor,
  redact,
  loading,
  to,
}: {
  icon?: IconLike;
  label: string;
  value: ReactNode;
  order?: number;
  className?: string;
  copyOnClick?: boolean;
  popover?: ReactNode;
  popoverIcon?: IconLike;
  limit?: string | null;
  details?: string | null;
  progress?: number | null;
  total?: number | null;
  valueColor?: MantineColor;
  redact?: boolean;
  loading?: boolean;
  /** Turns the card into a link to the given route */
  to?: string;
}) {
  const displayValue = redact && typeof value === 'string' ? <RedactedText value={value} /> : value;
  const shownProgress = loading ? null : progress;
  const color = usageColor(shownProgress, total);

  const card = (
    <Card
      className={to ? 'h-full' : className}
      style={to ? undefined : { order }}
      progress={shownProgress}
      total={total}
      progressColor={color}
      hoverable={!!to}
    >
      <Stat size='xs' aria-busy={loading || undefined} classNames={{ body: 'flex-1' }}>
        {icon && (
          <Stat.Icon style={{ width: 'auto', height: 'auto' }}>
            <ThemeIcon size='xl' radius='md' color={color}>
              <Icon size='xl' icon={icon} />
            </ThemeIcon>
          </Stat.Icon>
        )}
        <div className='flex w-full items-baseline justify-between gap-2'>
          <Stat.Label className='shrink-0'>{label}</Stat.Label>
          {details && !loading && <span className='text-xs text-(--mantine-color-dimmed) truncate'>{details}</span>}
          {popover && (
            <Popover position='bottom' withArrow shadow='md'>
              <Popover.Target>
                <Button variant='transparent' size='compact-xs'>
                  <Icon size='lg' icon={popoverIcon} />
                </Button>
              </Popover.Target>
              <Popover.Dropdown>{popover}</Popover.Dropdown>
            </Popover>
          )}
        </div>
        <Stat.Value
          suffix={limit && !loading ? `/ ${limit}` : undefined}
          style={valueColor ? { color: `var(--mantine-color-${valueColor}-text)` } : undefined}
        >
          {!loading && copyOnClick && typeof value === 'string' ? (
            <ScrollingText>
              <CopyOnClick content={value} className='text-left block'>
                {displayValue}
              </CopyOnClick>
            </ScrollingText>
          ) : (
            <StatTileValue value={displayValue} loading={loading} />
          )}
        </Stat.Value>
      </Stat>
    </Card>
  );

  if (!to) {
    return card;
  }

  return (
    <Link
      to={to}
      className={classNames('block rounded-(--mantine-radius-default) focus-visible:outline-2', className)}
      style={{ order }}
    >
      {card}
    </Link>
  );
}
