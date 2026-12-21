import { arrayMove } from '@dnd-kit/sortable';
import { faExclamationTriangle, faGear, faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ComponentProps, CSSProperties, memo, startTransition, useCallback, useMemo, useState } from 'react';
import { z } from 'zod';
import { httpErrorToHuman } from '@/api/axios.ts';
import createScheduleStep from '@/api/server/schedules/steps/createScheduleStep.ts';
import duplicateScheduleStep from '@/api/server/schedules/steps/duplicateScheduleStep.ts';
import updateScheduleStepsOrder from '@/api/server/schedules/steps/updateScheduleStepsOrder.ts';
import Button from '@/elements/buttons/Button.tsx';
import { DndContainer, DndItem, SortableItem } from '@/elements/dnd/DragAndDrop.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import EmptyState from '@/elements/feedback/EmptyState.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import ConditionalTooltip from '@/elements/overlays/ConditionalTooltip.tsx';
import { scheduleStepDefaultMapping, scheduleStepLabelMapping } from '@/lib/enums.ts';
import { serverScheduleSchema, serverScheduleStepSchema } from '@/lib/schemas/server/schedules.ts';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import { useServerStore, useServerStoreApi } from '@/stores/server.ts';
import StepCreateOrUpdateModal from './modals/StepCreateOrUpdateModal.tsx';
import StepCard, { StepCardBody } from './StepCard.tsx';
import { analyzeScheduleVariables } from './variableAnalysis.ts';

interface DndScheduleStep extends z.infer<typeof serverScheduleStepSchema>, DndItem {
  id: string;
}

const MemoizedStepCard = memo(StepCard);

const maxStepIndent = 8;

export function stepIndentStyle(indent: number): CSSProperties {
  return {
    marginLeft: indent > 0 ? `calc(${indent} * clamp(10px, 3vw, 28px))` : undefined,
    transition: 'margin-left 150ms ease',
  };
}

export function stepIndents(steps: z.infer<typeof serverScheduleStepSchema>[]): number[] {
  let depth = 0;

  return steps.map((step) => {
    const type = step.action.type;
    const indent = type === 'else_if' || type === 'else' || type === 'end_if' ? Math.max(depth - 1, 0) : depth;

    if (type === 'if') depth = Math.min(depth + 1, maxStepIndent);
    else if (type === 'end_if') depth = Math.max(depth - 1, 0);

    return indent;
  });
}

function sortSteps(steps: z.infer<typeof serverScheduleStepSchema>[]) {
  return [...steps].sort((a, b) => a.order - b.order);
}

function findBlockEnd(
  steps: z.infer<typeof serverScheduleStepSchema>[],
  startIndex: number,
  stopAtBranch: boolean,
): number {
  let depth = 0;

  for (let i = startIndex + 1; i < steps.length; i++) {
    const type = steps[i].action.type;

    if (type === 'if') depth++;
    else if (type === 'end_if') {
      if (depth === 0) return i;
      depth--;
    } else if (depth === 0 && stopAtBranch && (type === 'else_if' || type === 'else')) return i;
  }

  return steps.length;
}

function duplicateInsertIndex(steps: z.infer<typeof serverScheduleStepSchema>[], index: number): number {
  switch (steps[index].action.type) {
    case 'if':
      return Math.min(findBlockEnd(steps, index, false) + 1, steps.length);
    case 'else_if':
    case 'else':
      return findBlockEnd(steps, index, true);
    default:
      return index + 1;
  }
}

function insertSteps(
  steps: z.infer<typeof serverScheduleStepSchema>[],
  index: number,
  inserted: z.infer<typeof serverScheduleStepSchema>[],
) {
  return [...steps.slice(0, index), ...inserted, ...steps.slice(index)].map((step, i) => ({ ...step, order: i + 1 }));
}

function stepBlockIssues(steps: z.infer<typeof serverScheduleStepSchema>[]): {
  unclosedIf: boolean;
  orphanBranch: boolean;
} {
  let depth = 0;
  let orphanBranch = false;

  for (const step of steps) {
    const type = step.action.type;

    if (type === 'if') depth++;
    else if (type === 'end_if') {
      if (depth === 0) orphanBranch = true;
      else depth--;
    } else if ((type === 'else' || type === 'else_if') && depth === 0) orphanBranch = true;
  }

  return { unclosedIf: depth > 0, orphanBranch };
}

export default function StepsEditor({ schedule }: { schedule: z.infer<typeof serverScheduleSchema> }) {
  const { t, tItem } = useTranslations();
  const settings = useGlobalStore((state) => state.settings);
  const server = useServerStore((state) => state.server);
  const scheduleSteps = useServerStore((state) => state.scheduleSteps);
  const setScheduleSteps = useServerStore((state) => state.setScheduleSteps);
  const runningStepUuid = useServerStore((state) => state.runningScheduleSteps.get(schedule.uuid));
  const storeApi = useServerStoreApi();
  const { addToast } = useToast();

  const [openModal, setOpenModal] = useState<'edit' | 'create' | null>(null);
  const [childModalOpen, setChildModalOpen] = useState(false);
  const [dragProjection, setDragProjection] = useState<{ activeId: string; overId: string } | null>(null);

  const remainingSteps = settings.server.maxScheduleStepCount - scheduleSteps.length;
  const atLimit = remainingSteps <= 0;
  const limitTooltip = t('common.tooltip.limitReached.schedule', {
    items: tItem('scheduleStep', settings.server.maxScheduleStepCount),
  });

  const nextStepOrder = useMemo(
    () => scheduleSteps.reduce((max, step) => Math.max(max, step.order), 0) + 1,
    [scheduleSteps],
  );

  const handleStepUpdate = useCallback(
    (updatedStep: z.infer<typeof serverScheduleStepSchema>) => {
      setScheduleSteps(scheduleSteps.map((s) => (s.uuid === updatedStep.uuid ? updatedStep : s)));
    },
    [scheduleSteps, setScheduleSteps],
  );

  const handleStepDelete = useCallback(
    (stepUuid: string) => {
      setScheduleSteps(scheduleSteps.filter((step) => step.uuid !== stepUuid));
    },
    [scheduleSteps, setScheduleSteps],
  );

  const handleStepCreate = useCallback(
    (step: z.infer<typeof serverScheduleStepSchema>) => {
      setScheduleSteps([...storeApi.getState().scheduleSteps, step]);
    },
    [storeApi, setScheduleSteps],
  );

  const handleStepAddBranch = useCallback(
    async (step: z.infer<typeof serverScheduleStepSchema>, type: 'else_if' | 'else') => {
      const steps = sortSteps(storeApi.getState().scheduleSteps);
      const startIndex = steps.findIndex((s) => s.uuid === step.uuid);
      if (startIndex === -1) return;

      const insertIndex = findBlockEnd(steps, startIndex, type === 'else_if');

      try {
        const created = await createScheduleStep(server.uuid, schedule.uuid, {
          order: insertIndex + 1,
          action: scheduleStepDefaultMapping[type],
        });

        const reordered = insertSteps(steps, insertIndex, [created]);
        setScheduleSteps(reordered);
        addToast(t('pages.server.schedules.toast.step.created', {}), 'success');

        await updateScheduleStepsOrder(
          server.uuid,
          schedule.uuid,
          reordered.map((s) => s.uuid),
        );
      } catch (err) {
        addToast(httpErrorToHuman(err), 'error');
      }
    },
    [server.uuid, schedule.uuid, storeApi, setScheduleSteps, addToast, t],
  );

  const handleStepDuplicate = useCallback(
    async (step: z.infer<typeof serverScheduleStepSchema>) => {
      const created: z.infer<typeof serverScheduleStepSchema>[] = [];
      let steps = sortSteps(storeApi.getState().scheduleSteps);

      try {
        created.push(await duplicateScheduleStep(server.uuid, schedule.uuid, step.uuid));
        if (step.action.type === 'if') {
          created.push(
            await createScheduleStep(server.uuid, schedule.uuid, {
              order: step.order + 1,
              action: { type: 'end_if' },
            }),
          );
        }

        steps = sortSteps(storeApi.getState().scheduleSteps);
        const sourceIndex = steps.findIndex((s) => s.uuid === step.uuid);
        const reordered = insertSteps(
          steps,
          sourceIndex === -1 ? steps.length : duplicateInsertIndex(steps, sourceIndex),
          created,
        );
        setScheduleSteps(reordered);

        await updateScheduleStepsOrder(
          server.uuid,
          schedule.uuid,
          reordered.map((s) => s.uuid),
        );
        addToast(t('pages.server.schedules.toast.step.duplicated', {}), 'success');
      } catch (err) {
        addToast(httpErrorToHuman(err), 'error');
        if (created.length > 0) setScheduleSteps([...steps, ...created]);
      }
    },
    [server.uuid, schedule.uuid, storeApi, setScheduleSteps, addToast, t],
  );

  const handleDragOver = useCallback((activeId: string, overId: string | null) => {
    setDragProjection(overId && overId !== activeId ? { activeId, overId } : null);
  }, []);

  const handleDragCancel = useCallback(() => {
    setDragProjection(null);
  }, []);

  const handleDragEnd = useCallback(
    async (reorderedSteps: DndScheduleStep[]) => {
      setDragProjection(null);

      const stepsWithNewOrder = reorderedSteps.map((step, index) => ({
        ...step,
        order: index + 1,
      }));

      startTransition(() => {
        setScheduleSteps(stepsWithNewOrder);
      });

      await updateScheduleStepsOrder(
        server.uuid,
        schedule.uuid,
        reorderedSteps.map((s) => s.uuid),
      ).catch((err) => {
        addToast(httpErrorToHuman(err), 'error');
        setScheduleSteps(scheduleSteps);
      });
    },
    [server.uuid, schedule.uuid, scheduleSteps, setScheduleSteps, addToast],
  );

  const sortedSteps = useMemo(() => sortSteps(scheduleSteps), [scheduleSteps]);
  const blockIssues = useMemo(() => stepBlockIssues(sortedSteps), [sortedSteps]);
  const variableIssues = useMemo(() => analyzeScheduleVariables(schedule, sortedSteps).steps, [schedule, sortedSteps]);

  const canAddElseMap = useMemo(() => {
    const map = new Map<string, boolean>();

    sortedSteps.forEach((step, index) => {
      if (step.action.type !== 'if' && step.action.type !== 'else_if') return;

      let depth = 0;
      let hasElse = false;
      for (let i = index + 1; i < sortedSteps.length; i++) {
        const type = sortedSteps[i].action.type;

        if (type === 'if') depth++;
        else if (type === 'end_if') {
          if (depth === 0) break;
          depth--;
        } else if (type === 'else' && depth === 0) {
          hasElse = true;
          break;
        }
      }

      map.set(step.uuid, !hasElse);
    });

    return map;
  }, [sortedSteps]);

  const dndSteps: DndScheduleStep[] = useMemo(
    () =>
      sortedSteps.map((step) => ({
        ...step,
        id: step.uuid,
      })),
    [sortedSteps],
  );

  const renderOverlay = useCallback(
    (activeStep: DndScheduleStep | null) =>
      activeStep ? (
        <div style={{ cursor: 'grabbing' }}>
          <StepCardBody
            step={activeStep}
            label={scheduleStepLabelMapping[activeStep.action.type]()}
            isActive={activeStep.uuid === runningStepUuid}
            editable
            variableIssues={variableIssues.get(activeStep.uuid)}
          />
        </div>
      ) : null,
    [runningStepUuid, variableIssues],
  );

  if (!schedule || !scheduleSteps) {
    return (
      <div className='w-full'>
        <Spinner.Centered />
      </div>
    );
  }

  return (
    <>
      <StepCreateOrUpdateModal
        opened={openModal === 'create'}
        onClose={() => setOpenModal(null)}
        schedule={schedule}
        nextStepOrder={nextStepOrder}
        onStepCreate={handleStepCreate}
      />

      <Stack>
        {sortedSteps.length === 0 ? (
          <EmptyState
            icon={faGear}
            title={t('pages.server.schedules.steps.empty.title', {})}
            description={t('pages.server.schedules.steps.empty.description', {})}
          >
            <ConditionalTooltip enabled={atLimit} label={limitTooltip}>
              <Button
                onClick={() => setOpenModal('create')}
                leftSection={<FontAwesomeIcon icon={faPlus} />}
                disabled={atLimit}
              >
                {t('pages.server.schedules.button.createFirstStep', {})}
              </Button>
            </ConditionalTooltip>
          </EmptyState>
        ) : (
          <DndContainer
            items={dndSteps}
            callbacks={{ onDragEnd: handleDragEnd, onDragOver: handleDragOver, onDragCancel: handleDragCancel }}
            renderOverlay={renderOverlay}
            getItemLabel={(item) => scheduleStepLabelMapping[item.action.type]()}
          >
            {(items) => {
              let projectedItems = items;
              if (dragProjection) {
                const fromIndex = items.findIndex((item) => item.id === dragProjection.activeId);
                const toIndex = items.findIndex((item) => item.id === dragProjection.overId);

                if (fromIndex !== -1 && toIndex !== -1) {
                  projectedItems = arrayMove(items, fromIndex, toIndex);
                }
              }

              const projectedIndents = stepIndents(projectedItems);
              const indents = new Map(projectedItems.map((item, index) => [item.id, projectedIndents[index]]));

              return (
                <Stack gap='md'>
                  {items.map((step) => (
                    <SortableItem
                      key={step.id}
                      id={step.id}
                      disabled={openModal !== null || childModalOpen}
                      renderItem={({ dragHandleProps }) => (
                        <div style={stepIndentStyle(indents.get(step.id) ?? 0)}>
                          <MemoizedStepCard
                            editable
                            dragHandleProps={dragHandleProps as unknown as ComponentProps<'button'>}
                            onStepToggle={setChildModalOpen}
                            schedule={schedule}
                            step={step}
                            isActive={step.uuid === runningStepUuid}
                            variableIssues={variableIssues.get(step.id)}
                            onStepUpdate={handleStepUpdate}
                            onStepDelete={handleStepDelete}
                            onStepDuplicate={handleStepDuplicate}
                            onStepAddBranch={handleStepAddBranch}
                            canAddElse={canAddElseMap.get(step.id) ?? false}
                            remainingSteps={remainingSteps}
                          />
                        </div>
                      )}
                    />
                  ))}
                </Stack>
              );
            }}
          </DndContainer>
        )}

        {(blockIssues.unclosedIf || blockIssues.orphanBranch) && (
          <Alert icon={faExclamationTriangle} color='yellow'>
            <Stack gap={4}>
              {blockIssues.unclosedIf && <span>{t('pages.server.schedules.steps.warning.unclosedIf', {})}</span>}
              {blockIssues.orphanBranch && <span>{t('pages.server.schedules.steps.warning.orphanBranch', {})}</span>}
            </Stack>
          </Alert>
        )}

        {sortedSteps.length > 0 && (
          <Group justify='center'>
            <ConditionalTooltip enabled={atLimit} label={limitTooltip}>
              <Button
                onClick={() => setOpenModal('create')}
                leftSection={<FontAwesomeIcon icon={faPlus} />}
                disabled={atLimit}
              >
                {t('pages.server.schedules.button.addStep', {})}
              </Button>
            </ConditionalTooltip>
          </Group>
        )}
      </Stack>
    </>
  );
}
