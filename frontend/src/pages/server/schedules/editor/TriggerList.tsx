import { faPlus } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import Button from '@/elements/buttons/Button.tsx';
import Text from '@/elements/typography/Text.tsx';
import { scheduleTriggerIconMapping, scheduleTriggerLabelMapping } from '@/lib/enums.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { Selection, Trigger } from '../types.ts';
import { describeTrigger } from '../lib/describe.ts';
import { useAllSchedules, useScheduleNames } from '../lib/useAllSchedules.ts';
import FlowNode from './FlowNode.tsx';

interface TriggerListProps {
  triggers: Trigger[];
  selection: Selection | null;
  readOnly: boolean;
  onSelect: (selection: Selection) => void;
}

export default function TriggerList({ triggers, selection, readOnly, onSelect }: TriggerListProps) {
  const { t } = useTranslations();
  const { data: allSchedules } = useAllSchedules(triggers.some((trigger) => trigger.type === 'schedule_completion'));
  const scheduleNames = useScheduleNames(allSchedules);

  return (
    <div className='flex flex-col gap-2'>
      {triggers.length === 0 && (
        <Text size='sm' c='dimmed'>
          {t('pages.server.schedules.editor.when.empty', {})}
        </Text>
      )}
      {triggers.map((trigger, index) => (
        <FlowNode
          key={index}
          icon={scheduleTriggerIconMapping[trigger.type]}
          title={scheduleTriggerLabelMapping[trigger.type]()}
          summary={trigger.type === 'crash' ? undefined : describeTrigger(trigger, scheduleNames)}
          selected={selection?.kind === 'trigger' && selection.index === index}
          onSelect={() => onSelect({ kind: 'trigger', index })}
        />
      ))}
      {!readOnly && (
        <Button
          variant='default'
          className='self-start'
          leftSection={<FontAwesomeIcon icon={faPlus} />}
          data-panel-anchor={selection?.kind === 'newTrigger' || undefined}
          onClick={() => onSelect({ kind: 'newTrigger' })}
        >
          {t('pages.server.schedules.button.addTrigger', {})}
        </Button>
      )}
    </div>
  );
}
