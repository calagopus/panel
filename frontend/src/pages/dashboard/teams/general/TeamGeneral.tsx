import { faArrowRightFromBracket, faCog, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useNavigate } from 'react-router';
import { z } from 'zod';
import updateTeam from '@/api/me/teams/updateTeam.ts';
import Button from '@/elements/buttons/Button.tsx';
import TitleCard from '@/elements/data-display/TitleCard.tsx';
import TextArea from '@/elements/input/TextArea.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Text from '@/elements/typography/Text.tsx';
import { isTeamMember, teamManagementLabel } from '@/lib/domain/teams.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { userTeamSchema, userTeamUpdateSchema } from '@/lib/schemas/user/teams.ts';
import { useAsyncForm } from '@/plugins/form/useAsyncForm.ts';
import { useHydrateForm } from '@/plugins/form/useHydrateForm.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import TeamDeleteModal from '../modals/TeamDeleteModal.tsx';
import TeamLeaveModal from '../modals/TeamLeaveModal.tsx';

type Team = z.infer<typeof userTeamSchema>;
type TeamFormValues = z.infer<typeof userTeamUpdateSchema>;

const toFormValues = (team: Team): TeamFormValues => ({
  name: team.name,
  description: team.description ?? '',
});

function TeamMembership({ team }: { team: Team & { membership: NonNullable<Team['membership']> } }) {
  const { t } = useTranslations();
  const navigate = useNavigate();
  const modals = useModalState<'leave'>();

  return (
    <>
      <TeamLeaveModal team={team} {...modals.bind('leave')} onLeft={() => navigate('/account/teams')} />

      <TitleCard title={t('pages.account.teams.tabs.general.membership.title', {})} icon={faCog}>
        <Stack>
          <Text>
            {t('pages.account.teams.tabs.general.membership.content', {
              owner: team.owner.username,
              preset: team.membership.preset.name,
              management: teamManagementLabel(team.membership.management),
            }).md()}
          </Text>

          <Group>
            <Button
              color='red'
              leftSection={<FontAwesomeIcon icon={faArrowRightFromBracket} />}
              onClick={() => modals.open('leave')}
            >
              {t('pages.account.teams.button.leave', {})}
            </Button>
          </Group>
        </Stack>
      </TitleCard>
    </>
  );
}

function TeamSettings({ team }: { team: Team }) {
  const { t } = useTranslations();
  const toastAction = useToastAction();
  const modals = useModalState<'delete'>();

  const { form, handleSubmit, loading } = useAsyncForm<TeamFormValues>({
    initialValues: toFormValues(team),
    schema: userTeamUpdateSchema,
    onSubmit: async (values) => {
      await toastAction(updateTeam(team.uuid, values), {
        success: t('pages.account.teams.tabs.general.toast.updated', {}),
        invalidate: [queryKeys.user.teams.all()],
      });
      form.resetDirty();
    },
  });

  useHydrateForm(form, team, toFormValues);

  return (
    <>
      <TeamDeleteModal team={team} {...modals.bind('delete')} />

      <TitleCard title={t('pages.account.teams.tabs.general.settings.title', {})} icon={faCog}>
        <form onSubmit={handleSubmit}>
          <Stack>
            <TextInput withAsterisk label={t('common.form.name', {})} {...form.getInputProps('name')} />

            <TextArea label={t('common.form.description', {})} rows={3} {...form.getInputProps('description')} />

            <Group>
              <Button type='submit' loading={loading} disabled={!form.isValid()}>
                {t('common.button.save', {})}
              </Button>
              <Button
                color='red'
                leftSection={<FontAwesomeIcon icon={faTrash} />}
                onClick={() => modals.open('delete')}
              >
                {t('common.button.delete', {})}
              </Button>
            </Group>
          </Stack>
        </form>
      </TitleCard>
    </>
  );
}

export default function TeamGeneral({ team }: { team: Team }) {
  return isTeamMember(team) ? <TeamMembership team={team} /> : <TeamSettings team={team} />;
}
