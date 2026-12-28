import {
  faChevronRight,
  faEllipsisVertical,
  faGripVertical,
  faPen,
  faPlus,
  faPowerOff,
  faSearch,
  faTrash,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useComputedColorScheme } from '@mantine/core';
import classNames from 'classnames';
import { ComponentProps, KeyboardEvent } from 'react';
import { z } from 'zod';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Badge from '@/elements/data-display/Badge.tsx';
import Checkbox from '@/elements/input/Checkbox.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Menu from '@/elements/overlays/Menu.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import ScrollingText from '@/elements/ScrollingText.tsx';
import { serverPowerAction } from '@/lib/schemas/server/server.ts';
import { userServerGroupSchema } from '@/lib/schemas/user.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type PowerAction = z.infer<typeof serverPowerAction>;

const groupPowerActions: { action: PowerAction; color: string }[] = [
  { action: 'start', color: 'green' },
  { action: 'restart', color: 'gray' },
  { action: 'stop', color: 'red' },
];

interface ServerGroupHeaderProps {
  serverGroup: z.infer<typeof userServerGroupSchema>;
  dragHandleProps?: ComponentProps<'button'>;
  isExpanded: boolean;
  onToggleExpanded: () => void;
  serverCount: number;
  countLoading: boolean;
  search: string;
  onSearchChange: (search: string) => void;
  onSearchKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
  selectAll?: {
    checked: boolean;
    indeterminate: boolean;
    disabled: boolean;
    onChange: (checked: boolean) => void;
  };
  powerActionLoading: boolean;
  onPowerAction: (action: PowerAction) => void;
  onAddServer: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export default function ServerGroupHeader({
  serverGroup,
  dragHandleProps,
  isExpanded,
  onToggleExpanded,
  serverCount,
  countLoading,
  search,
  onSearchChange,
  onSearchKeyDown,
  selectAll,
  powerActionLoading,
  onPowerAction,
  onAddServer,
  onEdit,
  onDelete,
}: ServerGroupHeaderProps) {
  const { t, tItem } = useTranslations();
  const isDark = useComputedColorScheme('dark') === 'dark';

  return (
    <div
      id='server-group-item-header'
      className={classNames(
        'flex flex-col sm:flex-row sm:items-center sm:gap-3 px-3 bg-(--mantine-color-default) light:bg-(--mantine-color-gray-0) justify-between',
        isExpanded && 'border-b border-(--mantine-color-default-border)',
      )}
    >
      <div className='flex flex-row min-w-0 pt-2.5 sm:pt-0'>
        {dragHandleProps && (
          <ActionIcon
            size='md'
            variant='subtle'
            color='gray'
            style={{ cursor: 'grab', flexShrink: 0 }}
            className='text-(--mantine-color-dimmed)!'
            {...dragHandleProps}
          >
            <FontAwesomeIcon icon={faGripVertical} style={{ fontSize: 16 }} />
          </ActionIcon>
        )}

        <button
          onClick={onToggleExpanded}
          className='flex items-center gap-2.5 flex-1 min-w-0 text-left hover:opacity-80 transition-opacity'
        >
          <FontAwesomeIcon
            icon={faChevronRight}
            className={classNames(
              isExpanded ? 'rotate-90' : 'rotate-0',
              'transition duration-200 w-3 h-3 text-(--mantine-color-dimmed) shrink-0',
            )}
          />
          <span className='font-medium flex-1 min-w-0 text-left'>
            <ScrollingText>{serverGroup.name}</ScrollingText>
          </span>
          <Badge variant={isDark ? 'light' : 'filled'} color='gray' loading={countLoading}>
            {tItem('instance', serverCount)}
          </Badge>
        </button>
      </div>

      <div className='flex flex-row items-center gap-1 py-2.5 shrink-0 justify-end'>
        <TextInput
          placeholder={t('common.input.search', {})}
          size='xs'
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          onKeyDown={onSearchKeyDown}
          leftSection={<FontAwesomeIcon icon={faSearch} />}
          className='min-w-32 max-sm:flex-1 max-sm:max-w-48 max-sm:mr-auto'
        />
        <div className='flex flex-row items-center gap-1 justify-end'>
          {selectAll && (
            <Checkbox
              size='xs'
              className='mx-1 shrink-0'
              aria-label={t('common.button.selectAll', {})}
              title={t('common.button.selectAll', {})}
              checked={selectAll.checked}
              indeterminate={selectAll.indeterminate}
              disabled={selectAll.disabled}
              onChange={(e) => selectAll.onChange(e.currentTarget.checked)}
            />
          )}
          <Menu shadow='md' width={200} position='bottom-end'>
            <Menu.Target>
              <Tooltip label={t('pages.account.home.tooltip.groupActions', {})}>
                <ActionIcon
                  variant='subtle'
                  color='gray'
                  size='sm'
                  disabled={powerActionLoading}
                  loading={powerActionLoading}
                >
                  <FontAwesomeIcon icon={faEllipsisVertical} className='w-3.5 h-3.5' />
                </ActionIcon>
              </Tooltip>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>{t('pages.account.home.bulkActions.groupActions', {})}</Menu.Label>
              {groupPowerActions.map(({ action, color }) => (
                <Menu.Item
                  key={action}
                  leftSection={<FontAwesomeIcon icon={faPowerOff} />}
                  color={color}
                  onClick={() => onPowerAction(action)}
                  disabled={powerActionLoading || serverCount === 0}
                >
                  {t(`common.enum.serverPowerAction.${action}`, {})}
                </Menu.Item>
              ))}
            </Menu.Dropdown>
          </Menu>
          <Tooltip label={t('pages.account.home.tooltip.addServerToGroup', {})}>
            <ActionIcon variant='subtle' color='gray' size='sm' onClick={onAddServer}>
              <FontAwesomeIcon icon={faPlus} className='w-3.5 h-3.5' />
            </ActionIcon>
          </Tooltip>
          <Tooltip label={t('common.tooltip.edit', {})}>
            <ActionIcon variant='subtle' color='gray' size='sm' onClick={onEdit}>
              <FontAwesomeIcon icon={faPen} className='w-3.5 h-3.5' />
            </ActionIcon>
          </Tooltip>
          <Tooltip label={t('common.tooltip.delete', {})}>
            <ActionIcon variant='subtle' color='red' size='sm' onClick={onDelete}>
              <FontAwesomeIcon icon={faTrash} className='w-3.5 h-3.5' />
            </ActionIcon>
          </Tooltip>
        </div>
      </div>
    </div>
  );
}
