import { faEllipsis } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { MantineTransition, Menu, MenuProps } from '@mantine/core';
import {
  createContext,
  type MouseEvent,
  memo,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
} from 'react';
import { ContextMenuRegistry } from 'shared/src/registries/slices/contextMenu';
import UnstyledButton from '@/elements/buttons/UnstyledButton.tsx';
import Icon, { type IconLike } from '@/elements/data-display/Icon.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export interface ContextMenuActionItem {
  type: 'action';
  icon?: IconLike;
  label: string;
  rightSection?: ReactNode;
  hidden?: boolean;
  disabled?: boolean;
  tooltip?: string;
  loading?: boolean;
  onClick?: (e: MouseEvent) => void | Promise<unknown>;
  color?: 'gray' | 'red';
  /** nested submenus are supported @since 1.2.11 */
  items?: ContextMenuItem[];
  canAccess?: boolean;
}

export interface ContextMenuDividerItem {
  type: 'divider';
  hidden?: boolean;
  canAccess?: boolean;
}

export type ContextMenuItem = ContextMenuActionItem | ContextMenuDividerItem;

interface ContextMenuState {
  visible: boolean;
  x: number;
  y: number;
  items: ContextMenuItem[];
  menuProps?: MenuProps;
  owner?: string;
}

interface ContextMenuContextType {
  showMenu: (x: number, y: number, items: ContextMenuItem[], menuProps?: MenuProps, owner?: string) => void;
  updateMenuItems: (owner: string, items: ContextMenuItem[]) => void;
  releaseMenu: (owner: string) => void;
  hideMenu: () => void;
}

const ContextMenuContext = createContext<ContextMenuContextType | undefined>(undefined);
const ContextMenuLoadingContext = createContext(false);

const ConditionalMenuTooltip = ({ label, children }: { label?: string; children: ReactNode }) =>
  label ? (
    <Tooltip label={label} position='left' multiline maw={280} innerClassName='w-full'>
      {children}
    </Tooltip>
  ) : (
    <>{children}</>
  );

const itemIcon = (item: ContextMenuActionItem) =>
  item.loading ? <Spinner size={14} /> : item.icon ? <Icon icon={item.icon} /> : undefined;

const SUBMENU_WIDTH = 300;

const MENU_TRANSITION: MantineTransition = {
  in: { opacity: 1, transform: 'scaleY(1)' },
  out: { opacity: 0, transform: 'scaleY(0)' },
  transitionProperty: 'transform, opacity',
};

function ContextMenuItems({
  items,
  x,
  depth,
  hideMenu,
}: {
  items: ContextMenuItem[];
  x: number;
  depth: number;
  hideMenu: () => void;
}) {
  const onClick = (item: ContextMenuActionItem) => (e: MouseEvent) => {
    if (!e.isTrusted) return;

    if (item.onClick) {
      item.onClick(e);
      hideMenu();
    }
  };

  return items
    .filter((item) => !item.hidden && item.canAccess !== false)
    .map((item, idx) =>
      item.type === 'divider' ? (
        <Menu.Divider key={idx} />
      ) : (item.items || []).length > 0 ? (
        <Menu.Sub
          key={idx}
          position={x + SUBMENU_WIDTH * (depth + 1) > window.innerWidth ? 'left-start' : 'right-start'}
          opened={item.disabled ? false : undefined}
        >
          <Menu.Sub.Target>
            <Menu.Sub.Item
              leftSection={itemIcon(item)}
              color={item.color === 'red' ? 'red' : undefined}
              disabled={item.disabled || item.loading}
              onClick={onClick(item)}
            >
              {item.label}
            </Menu.Sub.Item>
          </Menu.Sub.Target>

          <Menu.Sub.Dropdown>
            <ContextMenuItems items={item.items!} x={x} depth={depth + 1} hideMenu={hideMenu} />
          </Menu.Sub.Dropdown>
        </Menu.Sub>
      ) : (
        <ConditionalMenuTooltip key={idx} label={item.tooltip}>
          <Menu.Item
            leftSection={itemIcon(item)}
            rightSection={item.rightSection}
            color={item.color === 'red' ? 'red' : undefined}
            disabled={item.disabled || item.loading}
            onClick={onClick(item)}
          >
            {item.label}
          </Menu.Item>
        </ConditionalMenuTooltip>
      ),
    );
}

export const ContextMenuProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<ContextMenuState>({
    visible: false,
    x: 0,
    y: 0,
    items: [],
  });

  const showMenu = useCallback(
    (x: number, y: number, items: ContextMenuItem[], menuProps?: MenuProps, owner?: string) => {
      setState({ visible: true, x, y, items, menuProps, owner });
    },
    [],
  );

  const updateMenuItems = useCallback((owner: string, items: ContextMenuItem[]) => {
    setState((prev) => (prev.visible && prev.owner === owner && prev.items !== items ? { ...prev, items } : prev));
  }, []);

  const releaseMenu = useCallback((owner: string) => {
    setState((prev) => (prev.visible && prev.owner === owner ? { ...prev, visible: false } : prev));
  }, []);

  const hideMenu = useCallback(() => {
    setState((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      hideMenu();
    };

    if (state.visible) {
      document.addEventListener('scroll', handleScroll, { capture: true });
    }

    return () => document.removeEventListener('scroll', handleScroll, { capture: true });
  }, [state.visible, hideMenu]);

  const contextValue = useMemo(
    () => ({ showMenu, updateMenuItems, releaseMenu, hideMenu }),
    [showMenu, updateMenuItems, releaseMenu, hideMenu],
  );

  return (
    <ContextMenuContext.Provider value={contextValue}>
      <Menu
        disabled={!state.items.some((item) => item.type === 'action' && !item.hidden && item.canAccess !== false)}
        opened={state.visible}
        onClose={hideMenu}
        classNames={{ dropdown: 'context-menu-dropdown' }}
        styles={{ dropdown: { minWidth: 200 } }}
        withinPortal
        closeOnClickOutside
        transitionProps={{ transition: MENU_TRANSITION, duration: 200 }}
        {...state.menuProps}
      >
        <Menu.Target>
          <div
            style={{
              position: 'fixed',
              top: state.y,
              left: state.x,
              width: 1,
              height: 1,
              pointerEvents: 'none',
            }}
          />
        </Menu.Target>

        {children}

        <Menu.Dropdown>
          <ContextMenuItems items={state.items} x={state.x} depth={0} hideMenu={hideMenu} />
        </Menu.Dropdown>
      </Menu>
    </ContextMenuContext.Provider>
  );
};

export const useContextMenu = () => {
  const context = useContext(ContextMenuContext);
  if (!context) throw new Error('ContextMenu must be used within a ContextMenuProvider');
  return context;
};

export const useHideContextMenu = () => {
  const context = useContext(ContextMenuContext);

  return useCallback(() => context?.hideMenu(), [context]);
};

export type ContextMenuChildrenProps = {
  items: ContextMenuItem[];
  loading: boolean;
  openMenu: (x: number, y: number) => void;
  hideMenu: () => void;
};

type ContextMenuProps<P = unknown> = {
  items: ContextMenuItem[];
  enabled?: boolean;
  loading?: boolean;
  menuProps?: MenuProps;
  children: (ctx: ContextMenuChildrenProps) => ReactNode;
} & ({ registry: ContextMenuRegistry<P>; registryProps: P } | { registry?: never; registryProps?: never });

function ContextMenuBase<P>({
  items: rawItems = [],
  registry,
  registryProps,
  enabled = true,
  loading: loadingProp = false,
  menuProps,
  children,
}: ContextMenuProps<P>) {
  const context = useContext(ContextMenuContext);

  if (enabled && !context) {
    throw new Error('ContextMenu must be used within a ContextMenuProvider');
  }

  const interceptedItems = useMemo(() => {
    const combinedItems = [...rawItems];

    if (enabled && registry && registryProps) {
      for (const interceptor of registry.itemInterceptors) {
        interceptor(combinedItems, registryProps);
      }
    }

    return combinedItems.filter((item) => item);
  }, [rawItems, registry, registryProps, enabled]);

  const owner = useId();
  const [pendingKeys, setPendingKeys] = useState<string[]>([]);
  const loading = loadingProp || pendingKeys.length > 0;

  const items = useMemo(() => {
    const track = (item: ContextMenuItem, key: string): ContextMenuItem =>
      item.type === 'divider'
        ? item
        : {
            ...item,
            disabled: item.disabled || loading,
            loading:
              item.loading || pendingKeys.some((pendingKey) => pendingKey === key || pendingKey.startsWith(`${key}.`)),
            onClick:
              item.onClick &&
              ((e: MouseEvent) => {
                const result = item.onClick!(e);

                if (result instanceof Promise) {
                  setPendingKeys((keys) => [...keys, key]);
                  result.finally(() =>
                    setPendingKeys((keys) => {
                      const index = keys.indexOf(key);
                      return index === -1 ? keys : keys.toSpliced(index, 1);
                    }),
                  );
                }

                return result;
              }),
            items: item.items?.map((subItem, subIdx) => track(subItem, `${key}.${subIdx}`)),
          };

    return interceptedItems.map((item, idx) => track(item, `${idx}`));
  }, [interceptedItems, loading, pendingKeys]);

  const showMenu = context?.showMenu;
  const updateMenuItems = context?.updateMenuItems;
  const releaseMenu = context?.releaseMenu;
  const contextHideMenu = context?.hideMenu;

  useEffect(() => {
    updateMenuItems?.(owner, items);
  }, [updateMenuItems, owner, items]);

  useEffect(() => () => releaseMenu?.(owner), [releaseMenu, owner]);

  const openMenu = useCallback(
    (x: number, y: number) => {
      if (!enabled) return;
      showMenu?.(x, y, items, menuProps, owner);
    },
    [items, showMenu, enabled, menuProps, owner],
  );

  const hideMenu = useCallback(() => {
    contextHideMenu?.();
  }, [contextHideMenu]);

  return (
    <>
      {enabled &&
        registry &&
        registryProps &&
        registry.componentItemInterceptors.map((Interceptor, idx) => (
          <Interceptor key={`context-menu-interceptor-${idx}`} items={items} {...registryProps} />
        ))}

      <ContextMenuLoadingContext.Provider value={loading}>
        {children({ items, loading, openMenu, hideMenu })}
      </ContextMenuLoadingContext.Provider>
    </>
  );
}

const ContextMenu = memo(ContextMenuBase) as typeof ContextMenuBase;

const ContextMenuToggle = memo(
  ({ openMenu, items }: { openMenu: (x: number, y: number) => void; items: ContextMenuItem[] }) => {
    const { t } = useTranslations();
    const loading = useContext(ContextMenuLoadingContext);

    if (!items.some((item) => item.type === 'action' && !item.hidden && item.canAccess !== false)) {
      return <td></td>;
    }

    return (
      <td
        className='relative cursor-pointer min-w-10 text-center'
        onClick={(e) => {
          e.stopPropagation();

          if (e.detail === 0) {
            const rect = e.currentTarget.getBoundingClientRect();
            openMenu(rect.left, rect.bottom);
            return;
          }

          openMenu(e.clientX, e.clientY);
        }}
      >
        <UnstyledButton
          type='button'
          c='inherit'
          aria-label={t('common.table.rowActions', {})}
          aria-haspopup='menu'
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
          }}
        >
          {loading ? <Spinner size={14} /> : <FontAwesomeIcon icon={faEllipsis} />}
        </UnstyledButton>
      </td>
    );
  },
);

ContextMenuToggle.displayName = 'ContextMenuToggle';

export default ContextMenu;
export { ContextMenuToggle };
