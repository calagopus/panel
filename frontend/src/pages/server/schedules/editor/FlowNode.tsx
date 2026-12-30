import classNames from 'classnames';
import { ReactNode, useEffect, useRef } from 'react';
import UnstyledButton from '@/elements/buttons/UnstyledButton.tsx';
import Icon, { IconLike } from '@/elements/data-display/Icon.tsx';
import Text from '@/elements/typography/Text.tsx';

interface FlowNodeProps {
  icon: IconLike;
  title: ReactNode;
  summary?: ReactNode;
  error?: ReactNode;
  selected?: boolean;
  running?: boolean;
  muted?: boolean;
  leftSection?: ReactNode;
  rightSection?: ReactNode;
  onSelect: () => void;
}

export default function FlowNode({
  icon,
  title,
  summary,
  error,
  selected = false,
  running = false,
  muted = false,
  leftSection,
  rightSection,
  onSelect,
}: FlowNodeProps) {
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!selected) return;

    button.current?.scrollIntoView({ block: 'nearest' });
    const focused = document.activeElement;
    if (focused === document.body || focused?.matches('[data-flow-node]'))
      button.current?.focus({ preventScroll: true });
  }, [selected]);

  return (
    <div
      className={classNames(
        'flex items-center gap-1 min-w-0 rounded-md border bg-(--mantine-color-default) transition-colors',
        selected
          ? 'border-(--mantine-primary-color-filled)'
          : error
            ? 'border-(--mantine-color-red-filled)'
            : 'border-(--mantine-color-default-border) hover:bg-(--mantine-color-default-hover)',
        'has-[[aria-pressed]:focus-visible]:outline-2 outline-offset-2 has-[[aria-pressed]:focus-visible]:outline-(--mantine-primary-color-filled)',
        running && 'outline-2 outline-(--mantine-color-green-filled)',
      )}
    >
      {leftSection}
      <UnstyledButton
        ref={button}
        type='button'
        data-flow-node
        data-panel-anchor={selected || undefined}
        aria-pressed={selected}
        className='flex! flex-1 items-center gap-3 min-w-0 px-3! py-2! scroll-my-20 outline-none!'
        onClick={onSelect}
      >
        <Icon icon={icon} className='w-4! shrink-0 text-(--mantine-color-dimmed)' />
        <span className='min-w-0 flex-1'>
          <Text component='span' display='block' size='sm' fw={muted ? 400 : 600} c={muted ? 'dimmed' : undefined}>
            {title}
          </Text>
          {summary && (
            <Text component='span' display='block' size='sm' c='dimmed' lineClamp={2} className='wrap-anywhere'>
              {summary}
            </Text>
          )}
          {error && (
            <Text component='span' display='block' size='sm' c='red' lineClamp={2} className='wrap-anywhere'>
              {error}
            </Text>
          )}
        </span>
      </UnstyledButton>
      {rightSection && <div className='flex items-center gap-1 pr-2 shrink-0'>{rightSection}</div>}
    </div>
  );
}
