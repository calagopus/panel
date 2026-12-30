import { scheduleStepDefaultMapping, scheduleTriggerDefaultMapping } from '@/lib/enums.ts';
import type { Condition, StepAction, StepType, Trigger, TriggerType } from '../types.ts';

export const SENSIBLE_USAGE_PERCENT = 90;
export const SENSIBLE_USAGE_BYTES = 1024 ** 3;

export const defaultCondition: Condition = { type: 'server_state', state: 'running' };

export function defaultTrigger(type: TriggerType): Trigger {
  if (type === 'resource_usage') {
    return {
      type,
      metric: 'cpu',
      comparator: 'greater_than',
      value: SENSIBLE_USAGE_PERCENT,
      percentage: true,
      forSeconds: 60,
    };
  }

  return scheduleTriggerDefaultMapping[type];
}

export function defaultAction(type: StepType): StepAction {
  if (type === 'if' || type === 'else_if' || type === 'ensure') return { type, condition: defaultCondition };

  return scheduleStepDefaultMapping[type];
}
