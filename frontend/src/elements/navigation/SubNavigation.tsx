import { faChevronDown } from '@fortawesome/free-solid-svg-icons';
import { Menu, Tabs } from '@mantine/core';
import React, { createContext, ReactNode, useContext, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Route, Routes, useLocation, useNavigate } from 'react-router';
import { HookableComponentBase, makeComponentHookable } from 'shared';
import { SubNavigationRegistry } from 'shared/src/registries/slices/subNavigation.ts';
import Icon, { type IconLike } from '@/elements/data-display/Icon.tsx';
import { type LazyString, resolveString } from '@/lib/lazy.ts';
import { pageNavigationCategoryId } from '@/lib/quickActions/coreQuickActions.tsx';
import { to } from '@/lib/routes.ts';
import { useQuickActions } from '@/plugins/quick-actions/useQuickActions.ts';
import { useAdminPermissions } from '@/plugins/usePermissions.ts';
import { usePageBreakpoint } from '@/plugins/viewport/usePageBreakpoint.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import AdminPermissionGuard from '@/routers/guards/AdminPermissionGuard.tsx';

interface BaseItemProp {
  name: LazyString;
  icon: IconLike;
  hidden?: boolean;
  permission?: string;
  end?: boolean;
}

interface RouteItem extends BaseItemProp {
  path: string;
  element: ReactNode;
  link?: never;
}

interface LinkItem extends BaseItemProp {
  link: string;
  path?: never;
  element?: never;
}

export type ItemProp = RouteItem | LinkItem;

type SubNavigationProps<P = unknown> = {
  baseUrl: string;
  items: ItemProp[];
  hideWhenSingle?: boolean;
  children?: ReactNode;
  showTabs?: boolean;
} & ({ registry: SubNavigationRegistry<P>; registryProps: P } | { registry?: never; registryProps?: never });

function useVisibleItems(items: ItemProp[]): ItemProp[] {
  const permissionMatrix = useAdminPermissions(items.flatMap((item) => item.permission ?? []));

  let permissionIndex = 0;
  const result: ItemProp[] = [];

  for (const item of items) {
    const canAccess = item.permission === undefined || permissionMatrix[permissionIndex++];
    if (canAccess && !item.hidden) result.push(item);
  }

  return result;
}

const itemPath = (baseUrl: string, item: ItemProp) => item.link ?? to(item.path, baseUrl);

const SubNavigationDepthContext = createContext(0);

function useSubNavigationQuickActions(baseUrl: string, items: ItemProp[], enabled: boolean, depth: number) {
  const navigate = useNavigate();
  const base = baseUrl.replace(/\/+$/, '');

  useQuickActions(
    items.map((item) => {
      const path = itemPath(baseUrl, item);

      return {
        id: `subNavigation:${path}`,
        category: pageNavigationCategoryId(depth),
        label: item.name,
        path: path.startsWith(base) ? path.slice(base.length) || '/' : path,
        icon: item.icon,
        perform: () => navigate(path),
      };
    }),
    enabled,
  );
}

function SubNavigationItem({ baseUrl, item }: { baseUrl: string; item: ItemProp }) {
  return (
    <NavLink key={resolveString(item.name)} to={itemPath(baseUrl, item)} end={item.end ?? true}>
      <Tabs.Tab key={resolveString(item.name)} value={resolveString(item.name)} leftSection={<Icon icon={item.icon} />}>
        {resolveString(item.name)}
      </Tabs.Tab>
    </NavLink>
  );
}

function SubNavigationMenu({
  baseUrl,
  items,
  activeItem,
  value,
  label,
  icon,
}: {
  baseUrl: string;
  items: ItemProp[];
  activeItem: ItemProp | undefined;
  value: string;
  label: string;
  icon?: IconLike;
}) {
  return (
    <Menu position='bottom-start'>
      <Menu.Target>
        <Tabs.Tab
          value={value}
          tabIndex={0}
          leftSection={icon && <Icon icon={icon} />}
          rightSection={<Icon icon={faChevronDown} />}
        >
          {label}
        </Tabs.Tab>
      </Menu.Target>
      <Menu.Dropdown>
        {items.map((item) => (
          <Menu.Item
            key={resolveString(item.name)}
            component={NavLink}
            to={itemPath(baseUrl, item)}
            end={item.end ?? true}
            leftSection={<Icon icon={item.icon} />}
            className='sub-navigation-menu-item'
            mod={{ active: item === activeItem }}
          >
            {resolveString(item.name)}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}

const MORE_VALUE = '__more__';

interface TabWidths {
  key: string;
  tabs: number[];
  more: number;
}

function fitTabs({ tabs, more }: TabWidths, available: number, activeIndex: number): number[] | null {
  const total = tabs.reduce((sum, width) => sum + width, 0);
  if (tabs.length < 2 || total <= available) return tabs.map((_, index) => index);

  let remaining = available - more - (tabs[activeIndex] ?? 0);
  if (remaining < 0) return null;

  const firstHidden = tabs.findIndex((width, index) => {
    if (index === activeIndex) return false;
    remaining -= width;
    return remaining < 0;
  });

  return tabs.flatMap((_, index) => (index < firstHidden || index === activeIndex ? [index] : []));
}

function useFittingTabs(enabled: boolean, itemsKey: string) {
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [widths, setWidths] = useState<TabWidths | null>(null);
  const [available, setAvailable] = useState(0);

  // every tab and the "more" menu are rendered for this one pass, which is never painted
  const measuring = enabled && widths?.key !== itemsKey;

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !enabled) return;

    const update = () => {
      if (root.clientWidth === 0) return;
      setAvailable(root.clientWidth);

      if (!measuring || !listRef.current) return;

      const measured = Array.from(listRef.current.children, (tab) => Number.parseFloat(getComputedStyle(tab).width));
      const more = measured.pop() ?? 0;
      setWidths({ key: itemsKey, tabs: measured, more });

      if (document.fonts.status === 'loading') document.fonts.ready.then(() => setWidths(null));
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(root);
    return () => observer.disconnect();
  }, [enabled, measuring, itemsKey]);

  return { rootRef, listRef, available, widths: measuring ? null : widths };
}

function SubNavigation<P>({
  baseUrl,
  items: baseItems,
  hideWhenSingle,
  registry,
  registryProps,
  children,
  showTabs = true,
}: SubNavigationProps<P>) {
  const { t } = useTranslations();
  const location = useLocation();
  const wide = usePageBreakpoint('md');
  const depth = useContext(SubNavigationDepthContext) + 1;

  const items = useMemo(() => {
    const items = [...baseItems];

    if (registry) {
      for (const interceptor of registry.itemInterceptors) {
        interceptor(items, registryProps);
      }
    }

    return items;
  }, [baseItems, registry, registryProps]);

  const visibleItems = useVisibleItems(items);
  const tabsShown = showTabs && (!hideWhenSingle || visibleItems.length > 1);
  const pathItems = items.filter((item) => item.path);

  useSubNavigationQuickActions(baseUrl, visibleItems, showTabs ? tabsShown : true, depth);

  const activeItem =
    items
      .filter((item) => {
        if (item.path) {
          if (item.path.includes('*')) {
            const segments = item.path.split('/').filter(Boolean);
            const locationSegments = location.pathname.replace(baseUrl, '').split('/').filter(Boolean);
            for (let i = 0; i < segments.length - 1; i++) {
              if (segments[i] !== locationSegments[i]) {
                return false;
              }
            }
            return true;
          }
          return location.pathname.endsWith(item.path);
        }
        if (item.link) return item.link === '/' ? location.pathname === '/' : location.pathname.endsWith(item.link);
        return false;
      })
      .sort((a, b) => (b.path?.length ?? b.link?.length ?? 0) - (a.path?.length ?? a.link?.length ?? 0))[0] ?? items[0];

  const activeValue = resolveString(activeItem?.name) ?? null;
  const { rootRef, listRef, available, widths } = useFittingTabs(
    tabsShown && wide,
    visibleItems.map((item) => resolveString(item.name)).join('\n'),
  );

  const allTabs = visibleItems.map((_, index) => index);
  const fittingTabs = widths ? fitTabs(widths, available, visibleItems.indexOf(activeItem)) : allTabs;
  const shownTabs = wide || visibleItems.length < 2 ? fittingTabs : null;
  const overflowItems = visibleItems.filter((_, index) => !shownTabs?.includes(index));
  const measuring = wide && !widths;

  return (
    <SubNavigationDepthContext.Provider value={depth}>
      <Tabs
        ref={rootRef}
        variant='outline'
        radius='md'
        my={tabsShown ? 'xs' : undefined}
        value={activeValue}
        classNames={{ root: 'sub-navigation', list: 'sub-navigation-list', tab: 'sub-navigation-tab' }}
      >
        {tabsShown && (
          <Tabs.List ref={listRef}>
            {shownTabs === null && activeItem ? (
              <SubNavigationMenu
                baseUrl={baseUrl}
                items={visibleItems}
                activeItem={activeItem}
                value={resolveString(activeItem.name)}
                label={resolveString(activeItem.name)}
                icon={activeItem.icon}
              />
            ) : (
              <>
                {(shownTabs ?? allTabs).map((index) => (
                  <SubNavigationItem
                    key={resolveString(visibleItems[index].name)}
                    baseUrl={baseUrl}
                    item={visibleItems[index]}
                  />
                ))}
                {(measuring || overflowItems.length > 0) && (
                  <SubNavigationMenu
                    baseUrl={baseUrl}
                    items={overflowItems}
                    activeItem={activeItem}
                    value={MORE_VALUE}
                    label={t('elements.subNavigation.more', {})}
                  />
                )}
              </>
            )}
          </Tabs.List>
        )}
        <Tabs.Panel
          value={activeValue}
          p={tabsShown ? { base: 'sm', md: 'md' } : undefined}
          className={tabsShown ? 'sub-navigation-panel' : undefined}
        >
          {pathItems.length > 0 && (
            <Routes>
              {pathItems.map((item) => (
                <Route key={item.path} element={<AdminPermissionGuard permission={item.permission ?? []} />}>
                  <Route path={item.path} element={item.element} />
                </Route>
              ))}
            </Routes>
          )}
          {children}
        </Tabs.Panel>
      </Tabs>
    </SubNavigationDepthContext.Provider>
  );
}

export default makeComponentHookable(SubNavigation) as typeof SubNavigation &
  HookableComponentBase<React.ComponentProps<typeof SubNavigation>>;
