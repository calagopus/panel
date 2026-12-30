import { faFilter } from '@fortawesome/free-solid-svg-icons';
import { serverScheduleConditionSchema } from '@/lib/schemas/server/schedules.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { Condition } from '../types.ts';
import type { InspectorPanelProps } from './Inspector.tsx';
import ConditionEditor from '../inputs/ConditionEditor.tsx';
import { analyzeScheduleVariables } from '../lib/variableAnalysis.ts';
import { DraftForm, Panel } from './Panel.tsx';
import VariableIssues from './VariableIssues.tsx';

export default function ConditionPanel({
  schedule,
  steps,
  readOnly,
  onClose,
  onDirtyChange,
  onSaveCondition,
}: InspectorPanelProps) {
  const { t } = useTranslations();

  return (
    <Panel title={t('pages.server.schedules.editor.onlyIf.title', {})} icon={faFilter} onClose={onClose}>
      <DraftForm<Condition>
        saved={schedule.condition}
        initial={schedule.condition}
        schema={serverScheduleConditionSchema}
        readOnly={readOnly}
        onDirtyChange={onDirtyChange}
        onSave={onSaveCondition}
      >
        {(draft, setDraft, errors) => (
          <>
            <VariableIssues issues={analyzeScheduleVariables({ ...schedule, condition: draft }, steps).condition} />
            <ConditionEditor
              noneLabel={t('pages.server.schedules.editor.onlyIf.always', {})}
              value={draft}
              errors={errors}
              onChange={setDraft}
            />
          </>
        )}
      </DraftForm>
    </Panel>
  );
}
