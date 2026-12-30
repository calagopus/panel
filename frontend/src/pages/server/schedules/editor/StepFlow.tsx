import { faPlus, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import classNames from 'classnames';
import { ComponentProps, ReactNode, useMemo, useState } from 'react';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Button from '@/elements/buttons/Button.tsx';
import { DndContainer, DndItem, SortableItem } from '@/elements/dnd/DragAndDrop.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import Text from '@/elements/typography/Text.tsx';
import { restrictToVerticalAxis } from '@/lib/dragAndDrop.ts';
import { scheduleStepLabelMapping } from '@/lib/enums.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import { useServerStore } from '@/stores/server.ts';
import type { Schedule, Selection, Step } from '../types.ts';
import type { StepActions } from './useStepActions.ts';
import { blockRange, FlowItem, isMarker, layoutFlow } from '../lib/flow.ts';
import { analyzeScheduleVariables } from '../lib/variableAnalysis.ts';
import StepMenu from './StepMenu.tsx';
import StepNode from './StepNode.tsx';

type DndStep = FlowItem & DndItem;

function Indented({ depth, children }: { depth: number; children: ReactNode }) {
  return (
    <div className='flex min-w-0'>
      {Array.from({ length: depth }, (_, level) => (
        <div
          key={level}
          aria-hidden
          className='w-3 sm:w-6 shrink-0 border-l-2 border-(--mantine-color-default-border)'
        />
      ))}
      <div className='flex-1 min-w-0'>{children}</div>
    </div>
  );
}

interface InsertPointProps {
  hidden: boolean;
  active: boolean;
  limitLabel: string | null;
  onInsert: () => void;
}

function InsertPoint({ hidden, active, limitLabel, onInsert }: InsertPointProps) {
  const { t } = useTranslations();
  const label = t('pages.server.schedules.editor.thenRun.insertHere', {});

  return (
    <div className='group flex h-5 items-center'>
      {!hidden && (
        <ActionIcon
          size={18}
          radius='xl'
          variant={active ? 'filled' : 'default'}
          disabled={limitLabel !== null}
          aria-label={label}
          title={limitLabel ?? label}
          className={classNames(
            'ml-3',
            !active && 'opacity-40 transition-opacity group-hover:opacity-100 focus-visible:opacity-100',
          )}
          data-panel-anchor={active || undefined}
          onClick={onInsert}
        >
          <FontAwesomeIcon icon={faPlus} size='2xs' />
        </ActionIcon>
      )}
    </div>
  );
}

interface StepFlowProps {
  schedule: Schedule;
  steps: Step[];
  selection: Selection | null;
  readOnly: boolean;
  actions: StepActions;
  onSelect: (selection: Selection) => void;
  onDelete: (step: Step) => void;
}

export default function StepFlow({ schedule, steps, selection, readOnly, actions, onSelect, onDelete }: StepFlowProps) {
  const { t, tItem } = useTranslations();
  const maxSteps = useGlobalStore((state) => state.settings.server.maxScheduleStepCount);
  const runningStep = useServerStore((state) => state.runningScheduleSteps.get(schedule.uuid));
  const [draggedUuid, setDraggedUuid] = useState<string | null>(null);

  const { items, unclosed } = useMemo(() => layoutFlow(steps), [steps]);
  const dndItems: DndStep[] = useMemo(() => items.map((item) => ({ ...item, id: item.step.uuid })), [items]);
  const issues = useMemo(() => analyzeScheduleVariables(schedule, steps).steps, [schedule, steps]);

  const remaining = maxSteps - steps.length;
  const full = remaining < 1;
  const limitLabel = t('common.tooltip.limitReached.schedule', { items: tItem('scheduleStep', maxSteps) });

  const indexOf = (uuid: string | null) => steps.findIndex((step) => step.uuid === uuid);

  const draggedIndex = indexOf(draggedUuid);
  const draggedRange = draggedIndex === -1 ? null : blockRange(steps, draggedIndex);
  const movesAlong = (step: Step) => {
    const index = indexOf(step.uuid);
    return !!draggedRange && index > draggedRange[0] && index <= draggedRange[1];
  };

  const node = (item: FlowItem, dragHandleProps?: ComponentProps<'div'>) => {
    const { step } = item;
    const selected = selection?.kind === 'step' && selection.uuid === step.uuid;

    return (
      <StepNode
        item={item}
        issues={issues.get(step.uuid)}
        running={runningStep === step.uuid}
        selected={selected}
        readOnly={readOnly}
        dragHandleProps={dragHandleProps}
        onSelect={() => onSelect({ kind: 'step', uuid: step.uuid })}
        menu={
          !readOnly && (
            <StepMenu
              item={item}
              steps={steps}
              selected={selected}
              remaining={remaining}
              actions={actions}
              onSelect={onSelect}
              onDelete={onDelete}
            />
          )
        }
      />
    );
  };

  return (
    <div>
      {unclosed > 0 && (
        <Alert color='yellow' icon={faTriangleExclamation} mb='sm'>
          <div className='flex flex-col items-start gap-2'>
            {t('pages.server.schedules.steps.warning.unclosedIf', {})}
            {!readOnly && (
              <Button
                size='xs'
                variant='default'
                disabled={actions.busy || full}
                onClick={() => void actions.create({ type: 'end_if' }, (current) => current.length)}
              >
                {t('pages.server.schedules.editor.thenRun.closeBlock', {})}
              </Button>
            )}
          </div>
        </Alert>
      )}
      {items.some((item) => item.orphan) && (
        <Alert color='yellow' icon={faTriangleExclamation} mb='sm'>
          {t('pages.server.schedules.steps.warning.orphanBranch', {})}
        </Alert>
      )}

      {steps.length === 0 ? (
        <Text size='sm' c='dimmed' mb='sm'>
          {readOnly
            ? t('pages.server.schedules.steps.empty.descriptionReadOnly', {})
            : t('pages.server.schedules.editor.thenRun.empty', {})}
        </Text>
      ) : (
        <DndContainer
          items={dndItems}
          modifiers={[restrictToVerticalAxis]}
          getItemLabel={(item) => scheduleStepLabelMapping[item.step.action.type]()}
          callbacks={{
            onDragStart: (item) => setDraggedUuid(item.id),
            onDragCancel: () => setDraggedUuid(null),
            onDragOver: (_, overId) => {
              if (overId === null) setDraggedUuid(null);
            },
            onDragEnd: async (_, from, to) => {
              await actions.move(from, to);
            },
          }}
          renderOverlay={(item) => (item ? node(item) : null)}
        >
          {(visible) =>
            visible.map((item) => (
              <SortableItem
                key={item.id}
                id={item.id}
                disabled={readOnly || actions.busy}
                renderItem={({ dragHandleProps }) => (
                  <div className={movesAlong(item.step) ? 'opacity-50' : undefined}>
                    <Indented depth={isMarker(item.step.action.type) && !item.orphan ? item.depth + 1 : item.depth}>
                      <InsertPoint
                        hidden={readOnly}
                        active={selection?.kind === 'newStep' && selection.before === item.step.uuid}
                        limitLabel={full ? limitLabel : null}
                        onInsert={() => onSelect({ kind: 'newStep', before: item.step.uuid })}
                      />
                    </Indented>
                    <Indented depth={item.depth}>{node(item, dragHandleProps)}</Indented>
                  </div>
                )}
              />
            ))
          }
        </DndContainer>
      )}

      {!readOnly && (
        <div className='mt-3'>
          <ConditionalTooltip enabled={full} label={limitLabel}>
            <Button
              variant='default'
              disabled={full}
              leftSection={<FontAwesomeIcon icon={faPlus} />}
              data-panel-anchor={(selection?.kind === 'newStep' && selection.before === null) || undefined}
              onClick={() => onSelect({ kind: 'newStep', before: null })}
            >
              {t('pages.server.schedules.button.addStep', {})}
            </Button>
          </ConditionalTooltip>
        </div>
      )}
    </div>
  );
}
