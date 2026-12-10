import { ScrollArea as MantineScrollArea, ScrollAreaAutosizeProps, ScrollAreaProps } from '@mantine/core';
import { forwardRef } from 'react';
import { makeComponentHookable } from 'shared';

const ScrollArea = forwardRef<HTMLDivElement, ScrollAreaProps>(({ ...rest }, ref) => {
  return <MantineScrollArea ref={ref} {...rest} />;
});

const ScrollAreaAutosize = forwardRef<HTMLDivElement, ScrollAreaAutosizeProps>(({ ...rest }, ref) => {
  return <MantineScrollArea.Autosize ref={ref} {...rest} />;
});

export default makeComponentHookable(ScrollArea, {
  Autosize: makeComponentHookable(ScrollAreaAutosize),
});
