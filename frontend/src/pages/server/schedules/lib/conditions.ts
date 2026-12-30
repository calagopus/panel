import type { Condition, ConditionType } from '../types.ts';
import { defaultCondition, SENSIBLE_USAGE_PERCENT } from './defaults.ts';

const MAX_LEVELS = 3;

const combiningTypes: string[] = ['and', 'or', 'not'] satisfies ConditionType[];

export const isCombining = (type: string) => combiningTypes.includes(type);

function levels(condition: Condition): number {
  switch (condition.type) {
    case 'and':
    case 'or':
      return 1 + Math.max(0, ...condition.conditions.map(levels));
    case 'not':
      return 1 + levels(condition.condition);
    default:
      return 0;
  }
}

function toChildren(condition: Condition): Condition[] {
  switch (condition.type) {
    case 'and':
    case 'or':
      return condition.conditions;
    case 'not':
      return [condition.condition];
    case 'none':
      return [defaultCondition];
    default:
      return [condition];
  }
}

export function convertCondition(previous: Condition, type: ConditionType): Condition {
  const variable = 'variable' in previous ? previous.variable : { variable: '' };

  switch (type) {
    case 'none':
      return { type };
    case 'and':
    case 'or':
      return { type, conditions: toChildren(previous) };
    case 'not': {
      const children = toChildren(previous);
      return { type, condition: children.length === 1 ? children[0] : previous };
    }
    case 'server_state':
      return { type, state: 'running' };
    case 'uptime':
      return { type, comparator: 'greater_than', value: 60_000 };
    case 'resource_usage':
      return { type, metric: 'cpu', comparator: 'greater_than', value: SENSIBLE_USAGE_PERCENT, percentage: true };
    case 'file_exists':
      return { type, file: '' };
    case 'variable_exists':
      return { type, variable };
    case 'variable_equals':
      return { type, variable, equals: '' };
    case 'variable_contains':
      return { type, variable, contains: '' };
    case 'variable_starts_with':
      return { type, variable, startsWith: '' };
    case 'variable_ends_with':
      return { type, variable, endsWith: '' };
  }
}

/** Whether a condition at this depth can become the given type without nesting too deeply. */
export const canConvertTo = (previous: Condition, type: ConditionType, depth: number) =>
  type === previous.type || !isCombining(type) || depth + levels(convertCondition(previous, type)) <= MAX_LEVELS;
