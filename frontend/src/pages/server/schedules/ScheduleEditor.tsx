import { faFilter } from '@fortawesome/free-solid-svg-icons';
import { useQueryClient } from '@tanstack/react-query';
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { httpErrorToHuman } from '@/api/axios.ts';
import getSchedule from '@/api/server/schedules/getSchedule.ts';
import getScheduleStatus from '@/api/server/schedules/getScheduleStatus.ts';
import getScheduleSteps from '@/api/server/schedules/steps/getScheduleSteps.ts';
import updateSchedule from '@/api/server/schedules/updateSchedule.ts';
import ServerContentContainer from '@/elements/containers/ServerContentContainer.tsx';
import ErrorState from '@/elements/feedback/ErrorState.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import Drawer from '@/elements/overlays/Drawer.tsx';
import Text from '@/elements/typography/Text.tsx';
import Title from '@/elements/typography/Title.tsx';
import { scheduleStepLabelMapping, scheduleTriggerLabelMapping } from '@/lib/enums.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useRouteParams } from '@/plugins/useRouteParams.ts';
import { usePageBreakpoint } from '@/plugins/viewport/usePageBreakpoint.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore, useServerStoreApi } from '@/stores/server.ts';
import type { Schedule, Selection, Step, StepAction, Trigger } from './types.ts';
import DeletionModal, { Deletion } from './editor/DeletionModal.tsx';
import EditorHeader from './editor/EditorHeader.tsx';
import FlowNode from './editor/FlowNode.tsx';
import Inspector from './editor/Inspector.tsx';
import InspectorColumn, { useInspectorWidth } from './editor/InspectorColumn.tsx';
import { useStablePanel } from './editor/StablePanel.tsx';
import StepFlow from './editor/StepFlow.tsx';
import TriggerList from './editor/TriggerList.tsx';
import { useArrowNavigation } from './editor/useArrowNavigation.ts';
import { useEditorSelection } from './editor/useEditorSelection.ts';
import { usePanelTabOrder } from './editor/usePanelTabOrder.ts';
import { useStepActions } from './editor/useStepActions.ts';
import { describeCondition } from './lib/describe.ts';
import { blockRange, sortSteps } from './lib/flow.ts';

function Stage({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section>
      <Title order={2} size='h3'>
        {title}
      </Title>
      <Text size='sm' c='dimmed' mb='sm'>
        {description}
      </Text>
      {children}
    </section>
  );
}

export default function ScheduleEditor() {
  const { id } = useRouteParams<'id'>();

  return id ? <LoadedSchedule key={id} scheduleUuid={id} /> : null;
}

function LoadedSchedule({ scheduleUuid }: { scheduleUuid: string }) {
  const { t } = useTranslations();
  const store = useServerStoreApi();
  const serverUuid = useServerStore((state) => state.server.uuid);
  const schedule = useServerStore((state) => state.schedule);

  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stale = false;
    setError(null);

    Promise.all([getSchedule(serverUuid, scheduleUuid), getScheduleSteps(serverUuid, scheduleUuid)])
      .then(([schedule, steps]) => {
        if (stale) return;
        store.getState().setSchedule(schedule);
        store.getState().setScheduleSteps(steps);
        setLoaded(true);
      })
      .catch((error) => {
        if (!stale) setError(httpErrorToHuman(error));
      });

    getScheduleStatus(serverUuid, scheduleUuid)
      .then((status) => {
        if (!stale) store.getState().setRunningScheduleStep(scheduleUuid, status.running ? status.step : null);
      })
      .catch(() => undefined);

    return () => {
      stale = true;
    };
  }, [store, serverUuid, scheduleUuid, attempt]);

  if (error || !loaded || schedule?.uuid !== scheduleUuid) {
    return (
      <ServerContentContainer title={t('pages.server.schedules.title', {})} hideTitleComponent>
        {error ? (
          <ErrorState error={error} onRetry={() => setAttempt((current) => current + 1)} />
        ) : (
          <Spinner.Centered />
        )}
      </ServerContentContainer>
    );
  }

  return <Editor schedule={schedule} />;
}

function Editor({ schedule }: { schedule: Schedule }) {
  const { t } = useTranslations();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toastAction = useToastAction();
  const store = useServerStoreApi();
  const server = useServerStore((state) => state.server);
  const storedSteps = useServerStore((state) => state.scheduleSteps);
  const steps = useMemo(() => sortSteps(storedSteps), [storedSteps]);

  const readOnly = !useServerCan('schedules.update');
  const wide = usePageBreakpoint('lg');
  const actions = useStepActions(server.uuid, schedule.uuid);

  const { selection, form, select, show, replaceForm, leaveForm, setDirty, discardPrompt, allowLeaving } =
    useEditorSelection(steps);
  const [deletion, setDeletion] = useState<Deletion | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const { gridRef, gridStyle, setInspectorWidth } = useInspectorWidth();

  const listUrl = `/server/${server.uuidShort}/schedules`;
  const listKey = queryKeys.server(server.uuid).schedules.all();

  useArrowNavigation({
    schedule,
    steps,
    selection,
    enabled: wide && !confirmingDelete && !discardPrompt.opened,
    onSelect: select,
  });

  usePanelTabOrder(gridRef, wide && selection !== null);

  const updateStored = (data: Partial<Schedule>) => {
    const current = store.getState().schedule;
    if (current?.uuid === schedule.uuid) store.getState().setSchedule({ ...current, ...data });
  };

  const patch = async (data: Partial<Pick<Schedule, 'enabled' | 'triggers' | 'condition'>>, silent = false) => {
    const saved = await toastAction.safe(
      async () => {
        await updateSchedule(server.uuid, schedule.uuid, data);
        return true;
      },
      { success: silent ? undefined : t('pages.server.schedules.toast.updated', {}), invalidate: [listKey] },
    );

    if (saved) updateStored(data);
    return !!saved;
  };

  const showCreated = (created: Selection) => replaceForm(wide ? created : null);

  const saveTrigger = async (index: number | null, trigger: Trigger) => {
    if (index !== null) {
      await patch({ triggers: schedule.triggers.map((other, i) => (i === index ? trigger : other)) });
      return;
    }

    const triggers = [...schedule.triggers, trigger];
    if (await patch({ triggers }, true)) showCreated({ kind: 'trigger', index: triggers.length - 1 });
  };

  const createStep = async (action: StepAction, before: string | null) => {
    const created = await actions.create(action, (current) => {
      const index = current.findIndex((step) => step.uuid === before);
      return index === -1 ? current.length : index;
    });
    if (created) showCreated({ kind: 'step', uuid: created.uuid });
  };

  const requestDelete = (next: Deletion) => {
    setDeletion(next);
    setConfirmingDelete(true);
  };

  const requestDeleteTrigger = (index: number) =>
    requestDelete({ kind: 'trigger', index, label: scheduleTriggerLabelMapping[schedule.triggers[index].type]() });

  const requestDeleteStep = (step: Step) => {
    const index = steps.findIndex((other) => other.uuid === step.uuid);
    if (index === -1) return;

    const [start, end] = blockRange(steps, index);
    requestDelete({
      kind: 'step',
      step,
      count: end - start + 1,
      label: scheduleStepLabelMapping[step.action.type](),
    });
  };

  const confirmDelete = async () => {
    if (deletion?.kind === 'step') {
      await actions.remove(deletion.step);
    } else if (deletion?.kind === 'trigger') {
      const triggers = schedule.triggers.filter((_, index) => index !== deletion.index);
      if (await patch({ triggers }, true)) show(null);
    }

    setConfirmingDelete(false);
  };

  const inspector = (
    <Inspector
      key={form}
      schedule={schedule}
      steps={steps}
      selection={selection}
      readOnly={readOnly}
      onClose={() => select(null)}
      onDirtyChange={setDirty}
      onLeaveForm={leaveForm}
      onSaveTrigger={saveTrigger}
      onDeleteTrigger={requestDeleteTrigger}
      onSaveCondition={(condition) => patch({ condition })}
      onCreateStep={createStep}
      onSaveStep={actions.update}
      onDeleteStep={requestDeleteStep}
    />
  );
  const { panel, slot } = useStablePanel(inspector);

  return (
    <ServerContentContainer title={schedule.name} hideTitleComponent>
      {panel}
      <ConfirmationModal
        opened={discardPrompt.opened}
        onClose={discardPrompt.cancel}
        title={t('pages.server.schedules.editor.discard.title', {})}
        confirm={t('common.button.discard', {})}
        onConfirmed={discardPrompt.confirm}
      >
        {t('pages.server.schedules.editor.discard.content', {})}
      </ConfirmationModal>
      <DeletionModal
        deletion={deletion}
        opened={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        onConfirmed={confirmDelete}
      />

      <EditorHeader
        schedule={schedule}
        listUrl={listUrl}
        readOnly={readOnly}
        onToggle={(enabled) => patch({ enabled }, true)}
        onRenamed={(name) => updateStored({ name })}
        onDeleted={() => {
          allowLeaving();
          queryClient.invalidateQueries({ queryKey: listKey });
          navigate(listUrl);
        }}
      />

      <div ref={gridRef} style={gridStyle} className='grid gap-6 lg:grid-cols-(--inspector-columns) items-start'>
        <div className='flex flex-col gap-8 min-w-0'>
          <Stage
            title={t('pages.server.schedules.editor.when.title', {})}
            description={t('pages.server.schedules.editor.when.description', {})}
          >
            <TriggerList triggers={schedule.triggers} selection={selection} readOnly={readOnly} onSelect={select} />
          </Stage>

          <Stage
            title={t('pages.server.schedules.editor.onlyIf.title', {})}
            description={t('pages.server.schedules.editor.onlyIf.description', {})}
          >
            <FlowNode
              icon={faFilter}
              title={
                schedule.condition.type === 'none'
                  ? t('pages.server.schedules.editor.onlyIf.always', {})
                  : describeCondition(schedule.condition)
              }
              muted={schedule.condition.type === 'none'}
              selected={selection?.kind === 'condition'}
              onSelect={() => select({ kind: 'condition' })}
            />
          </Stage>

          <Stage
            title={t('pages.server.schedules.editor.thenRun.title', {})}
            description={t('pages.server.schedules.editor.thenRun.description', {})}
          >
            <StepFlow
              schedule={schedule}
              steps={steps}
              selection={selection}
              readOnly={readOnly}
              actions={actions}
              onSelect={select}
              onDelete={requestDeleteStep}
            />
          </Stage>
        </div>

        {wide ? (
          <InspectorColumn gridRef={gridRef} onResize={setInspectorWidth}>
            {slot}
          </InspectorColumn>
        ) : (
          <Drawer
            opened={selection !== null}
            onClose={() => select(null)}
            position='right'
            size='md'
            withCloseButton={false}
          >
            {slot}
          </Drawer>
        )}
      </div>
    </ServerContentContainer>
  );
}
