import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { useState } from 'react';
import { scheduleTriggerIconMapping, scheduleTriggerLabelMapping } from '@/lib/enums.ts';
import { serverScheduleTriggerSchema } from '@/lib/schemas/server/schedules.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { Trigger, TriggerType } from '../types.ts';
import type { InspectorPanelProps } from './Inspector.tsx';
import { defaultTrigger } from '../lib/defaults.ts';
import { ChangeTypeButton, DeleteAction, DraftForm, Panel } from './Panel.tsx';
import TriggerForm from './TriggerForm.tsx';
import TypePicker from './TypePicker.tsx';

const triggerTypes = Object.keys(scheduleTriggerLabelMapping) as TriggerType[];

export function NewTriggerPanel({
  schedule,
  readOnly,
  onClose,
  onDirtyChange,
  onLeaveForm,
  onSaveTrigger,
}: InspectorPanelProps) {
  const { t } = useTranslations();
  const [type, setType] = useState<TriggerType | null>(null);

  if (type === null) {
    const options = triggerTypes.map((value) => ({
      value,
      label: scheduleTriggerLabelMapping[value](),
      icon: scheduleTriggerIconMapping[value],
    }));

    return (
      <Panel title={t('pages.server.schedules.editor.inspector.newTrigger', {})} icon={faPlus} onClose={onClose}>
        <TypePicker groups={[{ options }]} onPick={setType} />
      </Panel>
    );
  }

  return (
    <Panel title={scheduleTriggerLabelMapping[type]()} icon={scheduleTriggerIconMapping[type]} onClose={onClose}>
      <ChangeTypeButton onClick={() => onLeaveForm(() => setType(null))} />
      <DraftForm<Trigger>
        key={type}
        saved={null}
        initial={defaultTrigger(type)}
        schema={serverScheduleTriggerSchema}
        readOnly={readOnly}
        onDirtyChange={onDirtyChange}
        onSave={(trigger) => onSaveTrigger(null, trigger)}
      >
        {(draft, setDraft, errors) => (
          <TriggerForm trigger={draft} scheduleUuid={schedule.uuid} errors={errors} onChange={setDraft} />
        )}
      </DraftForm>
    </Panel>
  );
}

export function TriggerPanel({
  trigger,
  index,
  schedule,
  readOnly,
  onClose,
  onDirtyChange,
  onSaveTrigger,
  onDeleteTrigger,
}: InspectorPanelProps & { trigger: Trigger; index: number }) {
  return (
    <Panel
      title={scheduleTriggerLabelMapping[trigger.type]()}
      icon={scheduleTriggerIconMapping[trigger.type]}
      onClose={onClose}
      headerActions={!readOnly && <DeleteAction onClick={() => onDeleteTrigger(index)} />}
    >
      <DraftForm<Trigger>
        saved={trigger}
        initial={trigger}
        schema={serverScheduleTriggerSchema}
        readOnly={readOnly || trigger.type === 'crash'}
        onDirtyChange={onDirtyChange}
        onSave={(next) => onSaveTrigger(index, next)}
      >
        {(draft, setDraft, errors) => (
          <TriggerForm trigger={draft} scheduleUuid={schedule.uuid} errors={errors} onChange={setDraft} />
        )}
      </DraftForm>
    </Panel>
  );
}
