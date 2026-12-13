import { RollingNumber as MantineRollingNumber, RollingNumberProps } from '@mantine/core';
import { deepmerge } from 'deepmerge-ts';
import { forwardRef } from 'react';
import { makeComponentHookable } from 'shared';

const RollingNumber = forwardRef<HTMLDivElement, RollingNumberProps>(({ styles, ...rest }, ref) => {
  return (
    <MantineRollingNumber
      ref={ref}
      // digits sit in 1em cells with no gap, so the top of the next digit bleeds into the bottom edge, can be removed when mantine fixes
      styles={deepmerge(styles, { digit: { clipPath: 'inset(0 0 0.1em 0)' } })}
      {...rest}
    />
  );
});

export default makeComponentHookable(RollingNumber);
