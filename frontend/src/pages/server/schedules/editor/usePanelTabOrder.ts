import { RefObject, useEffect } from 'react';
import { isActiveWindow } from '@/plugins/quick-actions/useKeyboardShortcuts.ts';
import { useCurrentWindow } from '@/providers/CurrentWindowProvider.tsx';

const TABBABLE = 'a[href], button, input, select, textarea, [tabindex], [contenteditable=true]';

function tabbables(root: ParentNode): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter(
    (element) =>
      element.tabIndex >= 0 && !element.matches(':disabled') && element.checkVisibility({ visibilityProperty: true }),
  );
}

function focus(element: HTMLElement) {
  element.focus();
  if (element instanceof HTMLInputElement) element.select();
}

function entryPoint(panel: HTMLElement[]): HTMLElement | undefined {
  const close = panel.findIndex((element) => element.hasAttribute('data-autofocus'));

  const form = panel.filter((element) => element.closest('fieldset'));

  return (
    form.find((element) => element.matches('input, textarea, select')) ?? form[0] ?? panel[close + 1] ?? panel[close]
  );
}

export function usePanelTabOrder(containerRef: RefObject<HTMLElement | null>, enabled: boolean) {
  const { id: windowId } = useCurrentWindow();

  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (!isActiveWindow(windowId)) return;

      const anchor = containerRef.current?.querySelector<HTMLElement>('[data-panel-anchor]');
      const panel = containerRef.current?.querySelector<HTMLElement>('[data-panel]');
      const active = document.activeElement;

      if (!anchor || !panel || !active || active.closest('[role=dialog], [role=menu]')) return;

      const inside = tabbables(panel);
      const all = tabbables(document);
      const outside = all.filter((element) => !panel.contains(element));
      const position = outside.findIndex((element) => element === active);

      let target: HTMLElement | undefined;
      if (active === anchor || active === document.body) {
        if (!event.shiftKey) target = entryPoint(inside);
      } else if (panel.contains(active)) {
        if (event.shiftKey && active === inside[0]) target = anchor;
        else if (!event.shiftKey && active === inside.at(-1)) target = outside[outside.indexOf(anchor) + 1];
      } else if (position !== -1) {
        const offset = event.shiftKey ? -1 : 1;
        const next = all[all.indexOf(outside[position]) + offset];
        if (next && panel.contains(next)) target = outside[position + offset];
      }

      if (!target) return;
      event.preventDefault();
      focus(target);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [containerRef, enabled, windowId]);
}
