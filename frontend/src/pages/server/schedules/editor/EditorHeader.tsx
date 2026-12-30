import { faArrowLeft } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import { NavLink } from 'react-router';
import Switch from '@/elements/input/Switch.tsx';
import Title from '@/elements/typography/Title.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { Schedule } from '../types.ts';
import ScheduleRunInfo from '../list/ScheduleRunInfo.tsx';
import { RunControl, ScheduleMenu } from '../ScheduleControls.tsx';

interface EditorHeaderProps {
  schedule: Schedule;
  listUrl: string;
  readOnly: boolean;
  onToggle: (enabled: boolean) => Promise<unknown>;
  onRenamed: (name: string) => void;
  onDeleted: () => void;
}

export default function EditorHeader({
  schedule,
  listUrl,
  readOnly,
  onToggle,
  onRenamed,
  onDeleted,
}: EditorHeaderProps) {
  const { t } = useTranslations();
  const [toggling, setToggling] = useState(false);

  const toggle = async (enabled: boolean) => {
    setToggling(true);
    await onToggle(enabled);
    setToggling(false);
  };

  return (
    <>
      <NavLink to={listUrl} end className='inline-block mb-2 text-sm text-(--mantine-color-dimmed) hover:underline'>
        <FontAwesomeIcon icon={faArrowLeft} size='sm' className='mr-2' />
        {t('pages.server.schedules.editor.back', {})}
      </NavLink>

      <div className='flex flex-wrap items-center gap-x-4 gap-y-3 mb-6'>
        <div className='min-w-0 flex-1 basis-64'>
          <Title order={1} className='wrap-anywhere'>
            {schedule.name}
          </Title>
          <ScheduleRunInfo schedule={schedule} />
        </div>
        <div className='flex items-center gap-3'>
          <Switch
            label={schedule.enabled ? t('common.form.enabled', {}) : t('common.form.disabled', {})}
            checked={schedule.enabled}
            disabled={readOnly || toggling}
            onChange={(e) => toggle(e.currentTarget.checked)}
          />
          <RunControl schedule={schedule} />
          <ScheduleMenu schedule={schedule} onRenamed={onRenamed} onDeleted={onDeleted} />
        </div>
      </div>
    </>
  );
}
