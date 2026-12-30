import { faArrowPointer } from '@fortawesome/free-solid-svg-icons';
import EmptyState from '@/elements/feedback/EmptyState.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { Condition, Schedule, Selection, Step, StepAction, Trigger } from '../types.ts';
import ConditionPanel from './ConditionPanel.tsx';
import { NewStepPanel, StepPanel } from './StepPanels.tsx';
import { NewTriggerPanel, TriggerPanel } from './TriggerPanels.tsx';

export interface InspectorPanelProps {
  schedule: Schedule;
  steps: Step[];
  readOnly: boolean;
  onClose: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onLeaveForm: (proceed: () => void) => void;
  onSaveTrigger: (index: number | null, trigger: Trigger) => Promise<unknown>;
  onDeleteTrigger: (index: number) => void;
  onSaveCondition: (condition: Condition) => Promise<unknown>;
  onCreateStep: (action: StepAction, before: string | null) => Promise<unknown>;
  onSaveStep: (step: Step, action: StepAction) => Promise<unknown>;
  onDeleteStep: (step: Step) => void;
}

interface InspectorProps extends InspectorPanelProps {
  selection: Selection | null;
}

export default function Inspector({ selection, ...panel }: InspectorProps) {
  switch (selection?.kind) {
    case 'newTrigger':
      return <NewTriggerPanel {...panel} />;
    case 'trigger': {
      const trigger = panel.schedule.triggers[selection.index];
      return trigger ? <TriggerPanel {...panel} trigger={trigger} index={selection.index} /> : <NothingSelected />;
    }
    case 'condition':
      return <ConditionPanel {...panel} />;
    case 'newStep':
      return <NewStepPanel {...panel} before={selection.before} />;
    case 'step': {
      const step = panel.steps.find((other) => other.uuid === selection.uuid);
      return step ? <StepPanel {...panel} step={step} /> : <NothingSelected />;
    }
    default:
      return <NothingSelected />;
  }
}

function NothingSelected() {
  const { t } = useTranslations();

  return (
    <EmptyState
      flush
      icon={faArrowPointer}
      title={t('pages.server.schedules.editor.inspector.empty.title', {})}
      description={t('pages.server.schedules.editor.inspector.empty.description', {})}
    />
  );
}
