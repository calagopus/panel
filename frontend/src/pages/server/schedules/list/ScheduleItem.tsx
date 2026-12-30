import { faFilter } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import { NavLink } from 'react-router';
import updateSchedule from '@/api/server/schedules/updateSchedule.ts';
import Card from '@/elements/data-display/Card.tsx';
import Icon from '@/elements/data-display/Icon.tsx';
import Checkbox from '@/elements/input/Checkbox.tsx';
import Switch from '@/elements/input/Switch.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import Text from '@/elements/typography/Text.tsx';
import { scheduleTriggerIconMapping } from '@/lib/enums.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useServerCan } from '@/plugins/usePermissions.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useServerStore } from '@/stores/server.ts';
import type { Schedule } from '../types.ts';
import { describeCondition, describeTrigger } from '../lib/describe.ts';
import { RunControl, ScheduleMenu } from '../ScheduleControls.tsx';
import ScheduleRunInfo from './ScheduleRunInfo.tsx';

const MAX_TRIGGERS = 3;

interface ScheduleItemProps {
  schedule: Schedule;
  scheduleNames: Map<string, string>;
  selected: boolean;
  onSelectedChange?: (selected: boolean, range: boolean) => void;
}

export default function ScheduleItem({ schedule, scheduleNames, selected, onSelectedChange }: ScheduleItemProps) {
  const { t } = useTranslations();
  const toastAction = useToastAction();
  const server = useServerStore((state) => state.server);
  const canUpdate = useServerCan('schedules.update');
  const [toggling, setToggling] = useState(false);

  const toggle = async (enabled: boolean) => {
    setToggling(true);
    await toastAction.safe(updateSchedule(server.uuid, schedule.uuid, { enabled }), {
      success: t('pages.server.schedules.toast.updated', {}),
      invalidate: [queryKeys.server(server.uuid).schedules.all()],
    });
    setToggling(false);
  };

  return (
    <Card hoverable p='md' className={selected ? 'border-(--mantine-primary-color-filled)!' : undefined}>
      <div className='flex flex-wrap items-center gap-x-4 gap-y-3'>
        {onSelectedChange && (
          <Checkbox
            className='relative z-1'
            aria-label={t('pages.server.schedules.list.select', { name: schedule.name })}
            checked={selected}
            onChange={() => undefined}
            onClick={(e) => onSelectedChange(!selected, e.shiftKey)}
          />
        )}

        <div className='flex-1 basis-72 min-w-0'>
          <NavLink
            to={`/server/${server.uuidShort}/schedules/${schedule.uuid}`}
            // stretched over the card, controls sit above it
            className="font-semibold hover:underline wrap-anywhere after:absolute after:inset-0 after:content-['']"
          >
            {schedule.name}
          </NavLink>

          <div className='flex flex-wrap gap-x-4 gap-y-1 my-1'>
            {schedule.triggers.length === 0 && (
              <Text component='span' size='sm'>
                {t('pages.server.schedules.list.noTriggers', {})}
              </Text>
            )}
            {schedule.triggers.slice(0, MAX_TRIGGERS).map((trigger, index) => (
              <Text key={index} component='span' size='sm' className='wrap-anywhere'>
                <Icon
                  icon={scheduleTriggerIconMapping[trigger.type]}
                  size='sm'
                  className='mr-1.5 text-(--mantine-color-dimmed)'
                />
                {describeTrigger(trigger, scheduleNames)}
              </Text>
            ))}
            {schedule.triggers.length > MAX_TRIGGERS && (
              <Text component='span' size='sm' c='dimmed'>
                {t('common.moreItems', { count: schedule.triggers.length - MAX_TRIGGERS })}
              </Text>
            )}
            {schedule.condition.type !== 'none' && (
              <Tooltip multiline maw={360} label={describeCondition(schedule.condition)}>
                <Text component='span' size='sm' c='dimmed' className='relative z-1'>
                  <FontAwesomeIcon icon={faFilter} size='sm' className='mr-1.5' />
                  {t('pages.server.schedules.list.hasCondition', {})}
                </Text>
              </Tooltip>
            )}
          </div>

          <ScheduleRunInfo schedule={schedule} />
        </div>

        <div className='relative z-1 flex cursor-auto items-center gap-3'>
          <Switch
            aria-label={t('pages.server.schedules.list.enable', { name: schedule.name })}
            checked={schedule.enabled}
            disabled={!canUpdate || toggling}
            onChange={(e) => toggle(e.currentTarget.checked)}
          />
          <RunControl schedule={schedule} />
          <ScheduleMenu schedule={schedule} />
        </div>
      </div>
    </Card>
  );
}
