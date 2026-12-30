import type { Step, StepType } from '../types.ts';

const MAX_DEPTH = 6;

export interface FlowItem {
  step: Step;
  depth: number;
  number: number | null;
  orphan: boolean;
}

export const isBranch = (type: StepType) => type === 'else_if' || type === 'else';
export const isMarker = (type: StepType) => isBranch(type) || type === 'end_if';

export const sortSteps = (steps: Step[]) => [...steps].sort((a, b) => a.order - b.order);
export const renumber = (steps: Step[]) => steps.map((step, index) => ({ ...step, order: index + 1 }));

export function layoutFlow(steps: Step[]): { items: FlowItem[]; unclosed: number } {
  let open = 0;
  let number = 0;

  const items = steps.map((step) => {
    const { type } = step.action;
    const orphan = isMarker(type) && open === 0;
    const depth = isMarker(type) ? Math.max(open - 1, 0) : open;

    if (type === 'if') open++;
    else if (type === 'end_if') open = Math.max(open - 1, 0);

    return {
      step,
      depth: Math.min(depth, MAX_DEPTH),
      number: type === 'end_if' ? null : ++number,
      orphan,
    };
  });

  return { items, unclosed: open };
}

function followingMarkers(steps: Step[], index: number): number[] {
  const markers: number[] = [];
  let depth = 0;

  for (let i = index + 1; i < steps.length; i++) {
    const { type } = steps[i].action;

    if (type === 'if') depth++;
    else if (type === 'end_if') {
      if (depth === 0) return [...markers, i];
      depth--;
    } else if (depth === 0 && isBranch(type)) markers.push(i);
  }

  return markers;
}

export function blockRange(steps: Step[], index: number): [number, number] {
  const { type } = steps[index].action;
  if (type !== 'if' && !isBranch(type)) return [index, index];

  const markers = followingMarkers(steps, index);
  const last = markers.at(-1);
  if (last === undefined || steps[last].action.type !== 'end_if') return [index, index];

  return type === 'if' ? [index, last] : [index, markers[0] - 1];
}

export function branchInsertIndex(steps: Step[], index: number, type: 'else_if' | 'else'): number | null {
  const markers = followingMarkers(steps, index);
  const end = markers.at(-1);
  if (end === undefined || steps[end].action.type !== 'end_if') return null;

  const elseIndex = markers.find((marker) => steps[marker].action.type === 'else');
  if (type === 'else') return elseIndex === undefined ? end : null;

  return elseIndex ?? end;
}

export function insertAt(steps: Step[], index: number, inserted: Step[]): Step[] {
  return renumber([...steps.slice(0, index), ...inserted, ...steps.slice(index)]);
}

export function moveBlock(steps: Step[], from: number, to: number): Step[] {
  const [start, end] = blockRange(steps, from);
  if (to >= start && to <= end) return [...steps];

  const moved = steps.slice(start, end + 1);
  const rest = [...steps.slice(0, start), ...steps.slice(end + 1)];
  const target = rest.indexOf(steps[to]);

  return insertAt(rest, to > end ? target + 1 : target, moved);
}

const deletionRank = (type: StepType) => (type === 'if' ? 3 : type === 'end_if' ? 2 : isBranch(type) ? 1 : 0);

export function deletionOrder(steps: Step[]): Step[] {
  return [...steps].sort((a, b) => deletionRank(a.action.type) - deletionRank(b.action.type));
}
