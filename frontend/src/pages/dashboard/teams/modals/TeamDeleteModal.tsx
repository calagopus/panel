import { ModalProps } from '@mantine/core';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import deleteTeam from '@/api/me/teams/deleteTeam.ts';
import ForceDeleteModal from '@/elements/modals/ForceDeleteModal.tsx';
import { teamQueryKeys } from '@/lib/domain/teams.ts';
import { userTeamSchema } from '@/lib/schemas/user/teams.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type Props = Omit<ModalProps, 'title' | 'children'> & {
  team: z.infer<typeof userTeamSchema>;
};

export default function TeamDeleteModal({ team, ...props }: Props) {
  const { t } = useTranslations();
  const toastAction = useToastAction();
  const navigate = useNavigate();

  const [force, setForce] = useState(false);

  const doDelete = async () => {
    await toastAction(deleteTeam(team.uuid, { force }), {
      success: t('pages.account.teams.modal.deleteTeam.toast.deleted', {}),
      invalidate: teamQueryKeys(),
    });

    setForce(false);
    props.onClose();
    navigate('/account/teams');
  };

  return (
    <ForceDeleteModal
      title={t('pages.account.teams.modal.deleteTeam.title', {})}
      name={team.name}
      force={force}
      onForceChange={setForce}
      forceWarning={t('pages.account.teams.modal.deleteTeam.alert.forceWarning', {})}
      onConfirmed={doDelete}
      {...props}
    />
  );
}
