import equal from 'fast-deep-equal';
import { useKeyboardShortcuts } from '@/plugins/quick-actions/useKeyboardShortcuts.ts';
import type { Schedule, Selection, Step } from '../types.ts';

const OWN_ARROW_KEYS = [
  'input',
  'textarea',
  'select',
  'fieldset',
  '[contenteditable]',
  '[aria-haspopup]',
  '[role=button]',
  '[role=dialog]',
  '[role=listbox]',
  '[role=menu]',
  '[role=separator]',
  '[role=textbox]',
].join(',');

interface Options {
  schedule: Schedule;
  steps: Step[];
  selection: Selection | null;
  enabled: boolean;
  onSelect: (selection: Selection) => void;
}

export function useArrowNavigation({ schedule, steps, selection, enabled, onSelect }: Options) {
  const move = (event: KeyboardEvent, offset: 1 | -1) => {
    if (event.defaultPrevented) return;
    if (document.activeElement?.closest(OWN_ARROW_KEYS)) return;

    const items: Selection[] = [
      ...schedule.triggers.map((_, index) => ({ kind: 'trigger' as const, index })),
      { kind: 'condition' },
      ...steps.map((step) => ({ kind: 'step' as const, uuid: step.uuid })),
    ];
    const current = items.findIndex((item) => equal(item, selection));
    if (current === -1) return;

    event.preventDefault();
    const next = items[current + offset];
    if (next) onSelect(next);
  };

  useKeyboardShortcuts({
    enabled: enabled && selection !== null,
    shortcuts: [
      { key: 'ArrowDown', preventDefault: false, callback: (event) => move(event, 1) },
      { key: 'ArrowUp', preventDefault: false, callback: (event) => move(event, -1) },
    ],
  });
}
