import { z } from 'zod';
import {
  ServerSchedule,
  ServerScheduleCondition,
  ServerScheduleStep,
  serverScheduleStepBackupSelectorSchema,
  serverScheduleStepDynamicSchema,
  serverScheduleStepVariableSchema,
} from '@/lib/schemas/server/schedules.ts';

export type { ServerSchedule as Schedule, ServerScheduleStep as Step } from '@/lib/schemas/server/schedules.ts';

export type Condition = ServerScheduleCondition;
export type ConditionType = Condition['type'];
export type Trigger = ServerSchedule['triggers'][number];
export type TriggerType = Trigger['type'];
export type TriggerOf<T extends TriggerType> = Extract<Trigger, { type: T }>;
export type StepAction = ServerScheduleStep['action'];
export type StepType = StepAction['type'];
export type StepActionOf<T extends StepType> = Extract<StepAction, { type: T }>;
export type DynamicValue = z.infer<typeof serverScheduleStepDynamicSchema>;
export type Variable = z.infer<typeof serverScheduleStepVariableSchema>;
export type BackupSelector = z.infer<typeof serverScheduleStepBackupSelectorSchema>;

export type Selection =
  | { kind: 'trigger'; index: number }
  | { kind: 'newTrigger' }
  | { kind: 'condition' }
  | { kind: 'step'; uuid: string }
  | { kind: 'newStep'; before: string | null };
