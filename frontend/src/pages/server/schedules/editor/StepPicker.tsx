import { useQuery } from '@tanstack/react-query';
import getDatabaseInstances from '@/api/server/databases/instances/getDatabaseInstances.ts';
import {
  ScheduleStepGroup,
  scheduleStepDescriptionMapping,
  scheduleStepGroupLabelMapping,
  scheduleStepGroupMapping,
  scheduleStepIconMapping,
  scheduleStepLabelMapping,
  scheduleStepSelectionOrder,
} from '@/lib/enums.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import { useServerStore } from '@/stores/server.ts';
import type { StepType } from '../types.ts';
import { isMarker } from '../lib/flow.ts';
import TypePicker from './TypePicker.tsx';

const stepGroups: ScheduleStepGroup[] = ['server', 'backups', 'files', 'startup', 'advanced'];

export default function StepPicker({ stepCount, onPick }: { stepCount: number; onPick: (type: StepType) => void }) {
  const { t, tItem } = useTranslations();
  const maxSteps = useGlobalStore((state) => state.settings.server.maxScheduleStepCount);
  const server = useServerStore((state) => state.server);
  const canReadInstances = useServerCan('database-instances.read');

  const { data: instances } = useQuery({
    queryKey: [...queryKeys.server(server.uuid).databases.instances.all(), 'any'],
    queryFn: () => getDatabaseInstances(server.uuid, 1, undefined, 1),
    enabled: canReadInstances,
  });

  const noBackups =
    server.featureLimits.backups === 0 ? t('pages.server.schedules.form.stepUnavailable.noBackups', {}) : null;
  const noInstances = !canReadInstances
    ? t('pages.server.schedules.form.stepUnavailable.noInstanceAccess', {})
    : instances?.total === 0
      ? t('pages.server.schedules.form.stepUnavailable.noInstances', {})
      : null;

  const unavailable: Partial<Record<StepType, string | null>> = {
    // an If is created together with its End If
    if:
      maxSteps - stepCount < 2
        ? t('common.tooltip.limitReached.schedule', { items: tItem('scheduleStep', maxSteps) })
        : null,
    create_backup: noBackups,
    create_database_backup: noBackups ?? noInstances,
    restore_database_backup: noInstances,
    delete_database_backup: noInstances,
    move_database_backup: noInstances,
  };

  return (
    <TypePicker<StepType>
      searchable
      groups={stepGroups.map((group) => ({
        label: scheduleStepGroupLabelMapping[group](),
        // Else, Else If and End If only make sense inside of an If, its menu adds them in the right place
        options: scheduleStepSelectionOrder
          .filter((type) => scheduleStepGroupMapping[type] === group && !isMarker(type))
          .map((type) => ({
            value: type,
            label: scheduleStepLabelMapping[type](),
            description: scheduleStepDescriptionMapping[type](),
            icon: scheduleStepIconMapping[type],
            unavailable: unavailable[type],
          })),
      }))}
      onPick={onPick}
    />
  );
}
