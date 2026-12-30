import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import type { Step } from '../types.ts';

export type Deletion = { label: string } & (
  | { kind: 'trigger'; index: number }
  | { kind: 'step'; step: Step; count: number }
);

interface DeletionModalProps {
  deletion: Deletion | null;
  opened: boolean;
  onClose: () => void;
  onConfirmed: () => Promise<void>;
}

export default function DeletionModal({ deletion, opened, onClose, onConfirmed }: DeletionModalProps) {
  const { t, tItem } = useTranslations();

  const shared = { opened, onClose, onConfirmed, confirm: t('common.button.delete', {}) };

  if (deletion?.kind === 'step' && deletion.count > 1) {
    return (
      <ConfirmationModal {...shared} title={t('pages.server.schedules.editor.deleteBranch.title', {})}>
        {t('pages.server.schedules.editor.deleteBranch.content', { items: tItem('scheduleStep', deletion.count) })}
      </ConfirmationModal>
    );
  }

  return (
    <ConfirmationModal
      {...shared}
      title={
        deletion?.kind === 'trigger'
          ? t('pages.server.schedules.editor.deleteTrigger', {})
          : t('pages.server.schedules.modal.deleteStep.title', {})
      }
    >
      {t('common.modal.delete.content', { name: deletion?.label ?? '' }).md()}
    </ConfirmationModal>
  );
}
