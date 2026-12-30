import { Modal } from '@/elements/modals/Modal.tsx';
import { usePageBreakpoint } from '@/plugins/viewport/usePageBreakpoint.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { Schedule } from '../types.ts';
import Calendar from './Calendar.tsx';

interface CalendarModalProps {
  schedules: Schedule[];
  opened: boolean;
  onClose: () => void;
}

export default function CalendarModal({ schedules, opened, onClose }: CalendarModalProps) {
  const { t } = useTranslations();
  const wide = usePageBreakpoint('md');

  return (
    <Modal
      title={t('pages.server.schedules.calendar.title', {})}
      opened={opened}
      onClose={onClose}
      size='min(90rem, 95vw)'
      fullScreen={!wide}
    >
      <Calendar schedules={schedules} compact={!wide} />
    </Modal>
  );
}
