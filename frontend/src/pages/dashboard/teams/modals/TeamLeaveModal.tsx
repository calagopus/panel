import { ModalProps } from '@mantine/core';
import { z } from 'zod';
import leaveTeam from '@/api/me/teams/leaveTeam.ts';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import { teamQueryKeys } from '@/lib/domain/teams.ts';
import { userTeamSchema } from '@/lib/schemas/user/teams.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type Props = Omit<ModalProps, 'title' | 'children'> & {
  team: z.infer<typeof userTeamSchema>;
  onLeft?: () => void;
};

export default function TeamLeaveModal({ team, onLeft, ...props }: Props) {
  const { t } = useTranslations();
  const toastAction = useToastAction();

  const doLeave = async () => {
    await toastAction(leaveTeam(team.uuid), {
      success: t('pages.account.teams.modal.leaveTeam.toast.left', {}),
      invalidate: teamQueryKeys(),
    });

    props.onClose();
    onLeft?.();
  };

  return (
    <ConfirmationModal
      title={t('pages.account.teams.modal.leaveTeam.title', {})}
      confirm={t('pages.account.teams.button.leave', {})}
      onConfirmed={doLeave}
      {...props}
    >
      {t('pages.account.teams.modal.leaveTeam.content', { name: team.name }).md()}
    </ConfirmationModal>
  );
}
