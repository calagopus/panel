import {
  Card as MantineCard,
  CardProps as MantineCardProps,
  MantineColor,
  MantineSpacing,
  Progress,
} from '@mantine/core';
import classNames from 'classnames';
import { ComponentProps, forwardRef } from 'react';
import { makeComponentHookable } from 'shared';
import { usagePercent } from '@/lib/format/usage.ts';

export interface CardProps extends MantineCardProps {
  hoverable?: boolean;
  leftStripeClassName?: string;
  progress?: number | null;
  total?: number | null;
  progressColor?: MantineColor;
  progressMargin?: MantineSpacing;
}

const Card = forwardRef<HTMLDivElement, CardProps & ComponentProps<'div'>>(
  (
    {
      className,
      pl,
      hoverable = false,
      leftStripeClassName,
      progress,
      total,
      progressColor,
      progressMargin = 'md',
      children,
      ...rest
    },
    ref,
  ) => {
    const percent = usagePercent(progress, total);

    return (
      <MantineCard
        ref={ref}
        className={classNames(
          'relative',
          className,
          hoverable && 'transition-all! duration-190 hover:bg-white/2! hover:light:bg-black/3! cursor-pointer',
        )}
        pl={typeof pl === 'number' && leftStripeClassName ? pl + 4 : leftStripeClassName ? 20 : pl}
        radius='md'
        withBorder
        {...rest}
      >
        {leftStripeClassName && (
          <div className={classNames('absolute left-0 top-0 h-full w-1 mr-1', leftStripeClassName)} />
        )}
        {children}
        {percent !== null && (
          <MantineCard.Section mt={progressMargin}>
            <Progress value={percent} color={progressColor} size='sm' radius={0} transitionDuration={400} />
          </MantineCard.Section>
        )}
      </MantineCard>
    );
  },
);

export default makeComponentHookable(Card);
