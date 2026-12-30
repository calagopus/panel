import equal from 'fast-deep-equal';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useBlocker } from '@/plugins/useBlocker.ts';
import type { Selection, Step } from '../types.ts';

interface View {
  selection: Selection | null;
  form: number;
}

export function useEditorSelection(steps: Step[]) {
  const [{ selection, form }, setView] = useState<View>({ selection: null, form: 0 });
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState<{ proceed: () => void } | null>(null);

  const leaving = useRef(false);
  const blocker = useBlocker(dirty, true, () => !leaving.current);
  const blocked = blocker.state === 'blocked';

  const show = useCallback(
    (next: Selection | null) => setView((view) => ({ selection: next, form: view.form + 1 })),
    [],
  );

  const leaveForm = useCallback(
    (proceed: () => void) => {
      if (dirty) setPending({ proceed });
      else proceed();
    },
    [dirty],
  );

  const select = useCallback(
    (next: Selection | null) => {
      if (!equal(next, selection)) leaveForm(() => show(next));
    },
    [leaveForm, selection, show],
  );

  const replaceForm = (next: Selection | null) =>
    setView((view) => (view.form === form ? { selection: next, form: form + 1 } : view));

  const previousSteps = useRef(steps);
  useEffect(() => {
    const before = previousSteps.current;
    previousSteps.current = steps;

    const exists = (uuid: string) => steps.some((step) => step.uuid === uuid);

    setView((view) => {
      const { selection } = view;
      if (selection?.kind === 'step' && !exists(selection.uuid)) return { ...view, selection: null };

      if (selection?.kind === 'newStep' && selection.before !== null && !exists(selection.before)) {
        const index = before.findIndex((step) => step.uuid === selection.before);
        const following = index === -1 ? undefined : before.slice(index + 1).find((step) => exists(step.uuid));
        return { ...view, selection: { kind: 'newStep', before: following?.uuid ?? null } };
      }

      return view;
    });
  }, [steps]);

  const discardPrompt = {
    opened: pending !== null || blocked,
    cancel: () => {
      setPending(null);
      blocker.reset();
    },
    confirm: () => {
      if (blocked) {
        blocker.proceed();
        return;
      }

      pending?.proceed();
      setPending(null);
    },
  };

  return {
    selection,
    form,
    select,
    show,
    replaceForm,
    leaveForm,
    setDirty,
    discardPrompt,
    allowLeaving: () => {
      leaving.current = true;
    },
  };
}
