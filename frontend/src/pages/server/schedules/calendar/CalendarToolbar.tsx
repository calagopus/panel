import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Button from '@/elements/buttons/Button.tsx';
import SegmentedControl from '@/elements/layout/SegmentedControl.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import Text from '@/elements/typography/Text.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { CalendarView, calendarViews } from './model.ts';

interface CalendarToolbarProps {
  title: string;
  view: CalendarView;
  canGoBack: boolean;
  canUseOwnTime: boolean;
  ownTime: boolean;
  onMove: (amount: 1 | -1) => void;
  onToday: () => void;
  onViewChange: (view: CalendarView) => void;
  onOwnTimeChange: (ownTime: boolean) => void;
}

export default function CalendarToolbar({
  title,
  view,
  canGoBack,
  canUseOwnTime,
  ownTime,
  onMove,
  onToday,
  onViewChange,
  onOwnTimeChange,
}: CalendarToolbarProps) {
  const { t } = useTranslations();

  return (
    <div className='flex flex-wrap items-center gap-x-3 gap-y-2'>
      <div className='flex items-center gap-1'>
        <Tooltip label={t('pages.server.schedules.calendar.previous', {})}>
          <ActionIcon size='input-sm' variant='default' disabled={!canGoBack} onClick={() => onMove(-1)}>
            <FontAwesomeIcon icon={faChevronLeft} />
          </ActionIcon>
        </Tooltip>
        <Tooltip label={t('pages.server.schedules.calendar.next', {})}>
          <ActionIcon size='input-sm' variant='default' onClick={() => onMove(1)}>
            <FontAwesomeIcon icon={faChevronRight} />
          </ActionIcon>
        </Tooltip>
        <Button variant='default' onClick={onToday}>
          {t('pages.server.schedules.calendar.today', {})}
        </Button>
      </div>
      <Text fw={600} size='lg' aria-live='polite'>
        {title}
      </Text>

      <div className='ml-auto flex flex-wrap items-center gap-x-3 gap-y-2'>
        {canUseOwnTime && (
          <SegmentedControl
            aria-label={t('pages.server.schedules.calendar.timezone', {})}
            data={[
              { value: 'server', label: t('pages.server.schedules.calendar.serverTime', {}) },
              { value: 'own', label: t('pages.server.schedules.calendar.ownTime', {}) },
            ]}
            value={ownTime ? 'own' : 'server'}
            onChange={(value) => onOwnTimeChange(value === 'own')}
          />
        )}
        <SegmentedControl
          aria-label={t('pages.server.schedules.calendar.view', {})}
          data={calendarViews.map((value) => ({
            value,
            label: t(`pages.server.schedules.calendar.views.${value}`, {}),
          }))}
          value={view}
          onChange={(value) => onViewChange(value as CalendarView)}
        />
      </div>
    </div>
  );
}
