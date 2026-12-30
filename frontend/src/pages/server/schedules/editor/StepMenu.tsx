import { faClone, faCodeBranch, faEllipsisVertical, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Menu from '@/elements/overlays/Menu.tsx';
import { scheduleStepLabelMapping } from '@/lib/enums.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { Selection, Step } from '../types.ts';
import type { StepActions } from './useStepActions.ts';
import { defaultCondition } from '../lib/defaults.ts';
import { blockRange, branchInsertIndex, FlowItem } from '../lib/flow.ts';

interface StepMenuProps {
  item: FlowItem;
  steps: Step[];
  selected: boolean;
  remaining: number;
  actions: StepActions;
  onSelect: (selection: Selection) => void;
  onDelete: (step: Step) => void;
}

export default function StepMenu({ item, steps, selected, remaining, actions, onSelect, onDelete }: StepMenuProps) {
  const { t } = useTranslations();
  const { step, orphan } = item;
  const { type } = step.action;
  const index = steps.findIndex((other) => other.uuid === step.uuid);

  // the End If goes away together with its If
  if (index === -1 || (type === 'end_if' && !orphan)) return null;

  const [start, end] = blockRange(steps, index);
  const canAdd = (branch: 'else_if' | 'else') => type === 'if' && branchInsertIndex(steps, index, branch) !== null;

  const addBranch = async (branch: 'else_if' | 'else') => {
    const action = branch === 'else' ? { type: branch } : { type: branch, condition: defaultCondition };
    const created = await actions.create(action, (current) => {
      const currentIndex = current.findIndex((other) => other.uuid === step.uuid);
      return branchInsertIndex(current, currentIndex, branch) ?? current.length;
    });

    if (created) onSelect({ kind: 'step', uuid: created.uuid });
  };

  return (
    <Menu position='bottom-end' withinPortal>
      <Menu.Target>
        <ActionIcon
          variant='subtle'
          color='gray'
          loading={actions.busy && selected}
          aria-label={t('pages.server.schedules.step.aria.actions', { step: scheduleStepLabelMapping[type]() })}
        >
          <FontAwesomeIcon icon={faEllipsisVertical} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        {canAdd('else_if') && (
          <Menu.Item
            leftSection={<FontAwesomeIcon icon={faCodeBranch} />}
            disabled={actions.busy || remaining < 1}
            onClick={() => addBranch('else_if')}
          >
            {t('pages.server.schedules.button.addElseIf', {})}
          </Menu.Item>
        )}
        {canAdd('else') && (
          <Menu.Item
            leftSection={<FontAwesomeIcon icon={faCodeBranch} />}
            disabled={actions.busy || remaining < 1}
            onClick={() => addBranch('else')}
          >
            {t('pages.server.schedules.button.addElse', {})}
          </Menu.Item>
        )}
        {type !== 'else' && type !== 'end_if' && (
          <Menu.Item
            leftSection={<FontAwesomeIcon icon={faClone} />}
            disabled={actions.busy || remaining < end - start + 1}
            onClick={() => actions.duplicate(step)}
          >
            {t('common.button.duplicate', {})}
          </Menu.Item>
        )}
        <Menu.Item
          color='red'
          leftSection={<FontAwesomeIcon icon={faTrash} />}
          disabled={actions.busy}
          onClick={() => onDelete(step)}
        >
          {t('common.button.delete', {})}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
