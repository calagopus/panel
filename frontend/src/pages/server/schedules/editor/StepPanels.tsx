import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { useState } from 'react';
import Alert from '@/elements/feedback/Alert.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import { scheduleStepIconMapping, scheduleStepLabelMapping } from '@/lib/enums.ts';
import { serverScheduleStepActionSchema } from '@/lib/schemas/server/schedules.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { Schedule, Step, StepAction, StepType } from '../types.ts';
import type { InspectorPanelProps } from './Inspector.tsx';
import { defaultAction } from '../lib/defaults.ts';
import { analyzeScheduleVariables } from '../lib/variableAnalysis.ts';
import { ChangeTypeButton, DeleteAction, DraftForm, Panel } from './Panel.tsx';
import StepForm from './StepForm.tsx';
import StepPicker from './StepPicker.tsx';
import VariableIssues from './VariableIssues.tsx';

const draftIssues = (schedule: Schedule, others: Step[], draft: Pick<Step, 'uuid' | 'order' | 'action'>) =>
  analyzeScheduleVariables(schedule, [...others, draft]).steps.get(draft.uuid);

export function NewStepPanel({
  before,
  schedule,
  steps,
  readOnly,
  onClose,
  onDirtyChange,
  onLeaveForm,
  onCreateStep,
}: InspectorPanelProps & { before: string | null }) {
  const { t } = useTranslations();
  const [type, setType] = useState<StepType | null>(null);

  if (type === null) {
    return (
      <Panel title={t('pages.server.schedules.editor.inspector.newStep', {})} icon={faPlus} onClose={onClose}>
        <StepPicker stepCount={steps.length} onPick={setType} />
      </Panel>
    );
  }

  const following = steps.find((step) => step.uuid === before);
  const order = following ? following.order - 0.5 : (steps.at(-1)?.order ?? 0) + 1;

  return (
    <Panel title={scheduleStepLabelMapping[type]()} icon={scheduleStepIconMapping[type]} onClose={onClose}>
      <ChangeTypeButton onClick={() => onLeaveForm(() => setType(null))} />
      <DraftForm<StepAction>
        key={type}
        saved={null}
        initial={defaultAction(type)}
        schema={serverScheduleStepActionSchema}
        readOnly={readOnly}
        onDirtyChange={onDirtyChange}
        onSave={(action) => onCreateStep(action, before)}
      >
        {(draft, setDraft, errors) => (
          <>
            <VariableIssues issues={draftIssues(schedule, steps, { uuid: 'new', order, action: draft })} />
            <StepForm action={draft} errors={errors} onChange={setDraft} />
          </>
        )}
      </DraftForm>
    </Panel>
  );
}

export function StepPanel({
  step,
  schedule,
  steps,
  readOnly,
  onClose,
  onDirtyChange,
  onSaveStep,
  onDeleteStep,
}: InspectorPanelProps & { step: Step }) {
  const { t } = useTranslations();
  const { type } = step.action;
  const others = steps.filter((other) => other.uuid !== step.uuid);

  return (
    <Panel
      title={scheduleStepLabelMapping[type]()}
      icon={scheduleStepIconMapping[type]}
      onClose={onClose}
      headerActions={!readOnly && <DeleteAction onClick={() => onDeleteStep(step)} />}
    >
      <Stack>
        {step.error && (
          <Alert color='red' title={t('pages.server.schedules.list.lastRunFailed', {})}>
            {step.error}
          </Alert>
        )}
        <DraftForm<StepAction>
          saved={step.action}
          initial={step.action}
          schema={serverScheduleStepActionSchema}
          // these have nothing to configure
          readOnly={readOnly || type === 'else' || type === 'end_if'}
          onDirtyChange={onDirtyChange}
          onSave={(action) => onSaveStep(step, action)}
        >
          {(draft, setDraft, errors) => (
            <>
              <VariableIssues issues={draftIssues(schedule, others, { ...step, action: draft })} />
              <StepForm action={draft} errors={errors} onChange={setDraft} />
            </>
          )}
        </DraftForm>
      </Stack>
    </Panel>
  );
}
