import { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { faBoxArchive, faFile, faHeartPulse, faRotate } from '@fortawesome/free-solid-svg-icons';
import { scheduleStepDefaultMapping } from '@/lib/enums.ts';
import type { StepAction, Trigger } from '../types.ts';

export const templateIds = ['blank', 'restart', 'backup', 'crash'] as const;
export type TemplateId = (typeof templateIds)[number];

const daily = (hour: number): Trigger => ({
  type: 'cron',
  schedule: `0 0 ${hour} * * *`,
  weekInterval: 1,
  weekAnchor: null,
});

export const templates: Record<TemplateId, { icon: IconDefinition; triggers: Trigger[]; actions: StepAction[] }> = {
  blank: { icon: faFile, triggers: [], actions: [] },
  restart: {
    icon: faRotate,
    triggers: [daily(4)],
    actions: [{ type: 'send_power', ignoreFailure: false, action: 'restart' }],
  },
  backup: {
    icon: faBoxArchive,
    triggers: [daily(3)],
    actions: [scheduleStepDefaultMapping.create_backup],
  },
  crash: {
    icon: faHeartPulse,
    triggers: [{ type: 'crash' }],
    actions: [
      { type: 'sleep', duration: 10_000 },
      { type: 'send_power', ignoreFailure: true, action: 'start' },
    ],
  },
};
