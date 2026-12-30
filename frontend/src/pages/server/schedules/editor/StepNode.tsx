import { faGripVertical, faTriangleExclamation } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ComponentProps, ReactNode } from 'react';
import Badge from '@/elements/data-display/Badge.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import { scheduleStepIconMapping, scheduleStepLabelMapping } from '@/lib/enums.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { VariableIssue } from '../lib/variableAnalysis.ts';
import { describeAction } from '../lib/describe.ts';
import { FlowItem, isMarker } from '../lib/flow.ts';
import FlowNode from './FlowNode.tsx';

function IssueIcon({ issues }: { issues: VariableIssue[] }) {
  const { t } = useTranslations();

  return (
    <Tooltip
      multiline
      maw={320}
      label={issues
        .map(({ variable, kind }) => t(`pages.server.schedules.steps.warning.variable.${kind}`, { variable }))
        .join(' ')}
    >
      <FontAwesomeIcon icon={faTriangleExclamation} className='text-(--mantine-color-yellow-filled)' />
    </Tooltip>
  );
}

interface StepNodeProps {
  item: FlowItem;
  issues?: VariableIssue[];
  running: boolean;
  selected: boolean;
  readOnly: boolean;
  menu: ReactNode;
  dragHandleProps?: ComponentProps<'div'>;
  onSelect: () => void;
}

export default function StepNode({
  item,
  issues,
  running,
  selected,
  readOnly,
  menu,
  dragHandleProps,
  onSelect,
}: StepNodeProps) {
  const { t } = useTranslations();
  const { step, number, orphan } = item;
  const { type } = step.action;
  const label = scheduleStepLabelMapping[type]();

  // branches belong to their If and cannot be dragged out of it
  const draggable = !readOnly && (!isMarker(type) || orphan);

  return (
    <FlowNode
      icon={scheduleStepIconMapping[type]}
      title={number === null ? label : `${number}. ${label}`}
      summary={type === 'else' || type === 'end_if' ? undefined : describeAction(step.action)}
      error={step.error}
      muted={type === 'end_if'}
      running={running}
      selected={selected}
      onSelect={onSelect}
      leftSection={
        draggable && (
          <div
            {...dragHandleProps}
            aria-label={t('pages.server.schedules.step.aria.reorder', { step: label })}
            className='self-stretch flex items-center pl-3 text-(--mantine-color-dimmed)'
          >
            <FontAwesomeIcon icon={faGripVertical} size='sm' />
          </div>
        )
      }
      rightSection={
        <>
          {running && (
            <Badge color='green' variant='light' leftSection={<Spinner size={10} />}>
              {t('pages.server.schedules.view.badge.running', {})}
            </Badge>
          )}
          {'foreground' in step.action && !step.action.foreground && (
            <Badge color='gray' variant='light' className='max-sm:hidden!'>
              {t('pages.server.schedules.view.badge.background', {})}
            </Badge>
          )}
          {issues && issues.length > 0 && <IssueIcon issues={issues} />}
          {menu}
        </>
      }
    />
  );
}
