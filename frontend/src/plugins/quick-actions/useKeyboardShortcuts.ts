import { type DependencyList, useEffect, useRef } from 'react';
import { getShortcutDefinition } from '@/lib/quickActions/coreShortcuts.tsx';
import { getShortcutOverrides } from '@/lib/quickActions/shortcutOverrides.ts';
import { effectiveBinding, eventMatchesBinding, ModifierKey, ShortcutBinding } from '@/lib/quickActions/shortcuts.ts';
import { useCurrentWindow } from '@/providers/CurrentWindowProvider.tsx';

export type { ModifierKey };

interface ShortcutConfigBase {
  callback: (event: KeyboardEvent) => void;
  preventDefault?: boolean;
  allowWhenInputFocused?: boolean;
}

interface RegisteredShortcutConfig extends ShortcutConfigBase {
  id: string;
  key?: never;
  modifiers?: never;
}

interface InlineShortcutConfig extends ShortcutConfigBase {
  id?: never;
  key: string;
  modifiers?: ModifierKey[];
}

type ShortcutConfig = RegisteredShortcutConfig | InlineShortcutConfig;

interface UseKeyboardShortcutsOptions {
  shortcuts: ShortcutConfig[];
  enabled?: boolean;
  global?: boolean;
  deps?: DependencyList;
}

interface ResolvedShortcut {
  binding: ShortcutBinding | null;
  allowWhenInputFocused: boolean;
  preventDefault: boolean;
}

function resolveShortcut(shortcut: ShortcutConfig): ResolvedShortcut {
  if (shortcut.id !== undefined) {
    const definition = getShortcutDefinition(shortcut.id);
    return {
      binding: definition ? effectiveBinding(definition, getShortcutOverrides()) : null,
      allowWhenInputFocused: shortcut.allowWhenInputFocused ?? definition?.allowWhenInputFocused ?? false,
      preventDefault: shortcut.preventDefault ?? definition?.preventDefault ?? true,
    };
  }

  return {
    binding: { key: shortcut.key, modifiers: shortcut.modifiers ?? [] },
    allowWhenInputFocused: shortcut.allowWhenInputFocused ?? false,
    preventDefault: shortcut.preventDefault ?? true,
  };
}

let activeWindow: Element | null = null;

function trackActiveWindow(event: Event) {
  if (!(event.target instanceof Element)) return;

  const owner =
    event.target.closest('[id^="window_"][id$="_inner"]') ??
    event.target.closest('[data-mantine-window]')?.querySelector('[id^="window_"][id$="_inner"]');
  if (owner) activeWindow = owner;
}

document.addEventListener('pointerdown', trackActiveWindow, { capture: true });
document.addEventListener('focusin', trackActiveWindow, { capture: true });

export function isActiveWindow(windowId: number | null): boolean {
  return activeWindow?.isConnected ? activeWindow.id === `window_${windowId}_inner` : windowId === null;
}

interface ShortcutProvider {
  isActive: () => boolean;
  getShortcuts: () => ShortcutConfig[];
}

const activeProviders: ShortcutProvider[] = [];

function registerActiveShortcuts(provider: ShortcutProvider) {
  activeProviders.push(provider);

  return () => {
    const index = activeProviders.indexOf(provider);
    if (index !== -1) activeProviders.splice(index, 1);
  };
}

export interface ActiveShortcutMatch {
  preventDefault: boolean;
  callback: (event: KeyboardEvent) => void;
}

export function matchActiveInputShortcut(event: KeyboardEvent): ActiveShortcutMatch | null {
  for (const provider of activeProviders) {
    if (!provider.isActive()) continue;

    for (const shortcut of provider.getShortcuts()) {
      const { binding, allowWhenInputFocused, preventDefault } = resolveShortcut(shortcut);

      if (!binding || !allowWhenInputFocused) continue;
      if (!eventMatchesBinding(event, binding)) continue;

      return { preventDefault, callback: shortcut.callback };
    }
  }

  return null;
}

/**
 * Whether some registered shortcut already claims this event. Type-ahead handlers listen on the
 * window themselves, so without this they also fire for single-letter bindings such as duplicate.
 */
export function matchesActiveShortcut(event: KeyboardEvent): boolean {
  const inputFocused = isInputFocused();

  for (const provider of activeProviders) {
    if (!provider.isActive()) continue;

    for (const shortcut of provider.getShortcuts()) {
      const { binding, allowWhenInputFocused } = resolveShortcut(shortcut);

      if (!binding) continue;
      if (inputFocused && !allowWhenInputFocused) continue;
      if (eventMatchesBinding(event, binding)) return true;
    }
  }

  return false;
}

function deepActiveElement(): Element | null {
  let element = document.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  return element;
}

export function isInputFocused(): boolean {
  const target = deepActiveElement() as HTMLElement | null;
  if (target instanceof HTMLInputElement) return target.type !== 'checkbox' && target.type !== 'radio';
  return (
    target?.tagName === 'TEXTAREA' || target?.isContentEditable === true || target?.getAttribute('role') === 'textbox'
  );
}

export function useKeyboardShortcuts({
  shortcuts,
  enabled = true,
  global = false,
  deps = [],
}: UseKeyboardShortcutsOptions) {
  const { id: windowId } = useCurrentWindow();
  const shortcutsRef = useRef(shortcuts);

  useEffect(() => {
    shortcutsRef.current = shortcuts;
  });

  useEffect(() => {
    if (!enabled) return;

    const isActive = () => global || isActiveWindow(windowId);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isActive()) return;

      const inputFocused = isInputFocused();

      for (const shortcut of shortcutsRef.current) {
        const { binding, allowWhenInputFocused, preventDefault } = resolveShortcut(shortcut);

        if (!binding) continue;
        if (inputFocused && !allowWhenInputFocused) continue;
        if (!eventMatchesBinding(event, binding)) continue;

        if (preventDefault) event.preventDefault();
        shortcut.callback(event);
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const unregister = registerActiveShortcuts({ isActive, getShortcuts: () => shortcutsRef.current });

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      unregister();
    };
  }, [enabled, global, windowId, ...deps]);
}

export function useKeyboardShortcut(
  key: string,
  callback: (event: KeyboardEvent) => void,
  options: {
    id?: string;
    modifiers?: ModifierKey[];
    preventDefault?: boolean;
    allowWhenInputFocused?: boolean;
    enabled?: boolean;
    deps?: DependencyList;
  } = {},
) {
  const { id, modifiers, preventDefault, allowWhenInputFocused, enabled = true, deps = [] } = options;

  const shortcut: ShortcutConfig = id
    ? { id, callback, preventDefault, allowWhenInputFocused }
    : { key, modifiers, callback, preventDefault, allowWhenInputFocused };

  useKeyboardShortcuts({ shortcuts: [shortcut], enabled, deps });
}

export function matchesShortcut(event: KeyboardEvent, id: string): boolean {
  const definition = getShortcutDefinition(id);
  if (!definition) return false;

  const binding = effectiveBinding(definition, getShortcutOverrides());
  return binding ? eventMatchesBinding(event, binding) : false;
}
