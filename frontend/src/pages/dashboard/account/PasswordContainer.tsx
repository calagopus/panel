import { faUserLock } from '@fortawesome/free-solid-svg-icons';
import { useMemo } from 'react';
import { z } from 'zod';
import updatePassword from '@/api/me/account/updatePassword.ts';
import deleteSessions from '@/api/me/sessions/deleteSessions.ts';
import Button from '@/elements/buttons/Button.tsx';
import AccountCard, { ACCOUNT_CARD_ORDER, AccountCardProps } from '@/elements/containers/AccountCard.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import PasswordInput from '@/elements/input/PasswordInput.tsx';
import ReauthFields from '@/elements/input/ReauthFields.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import ConfirmationModal from '@/elements/modals/ConfirmationModal.tsx';
import { reauthPassword } from '@/lib/auth/reauth.ts';
import { queryKeys } from '@/lib/queryKeys.ts';
import { dashboardPasswordSchema } from '@/lib/schemas/dashboard.ts';
import { useAsyncForm } from '@/plugins/form/useAsyncForm.ts';
import { useToastAction } from '@/plugins/toast/useToastAction.ts';
import { useModalState } from '@/plugins/useModalState.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function PasswordContainer({ requireTwoFactorActivation }: AccountCardProps) {
  const { t, tItem } = useTranslations();
  const toastAction = useToastAction();
  const { user, setUser } = useAuth();
  const modals = useModalState<'logOutOtherSessions'>();

  const schema = useMemo(
    () =>
      dashboardPasswordSchema.refine((data) => !user?.hasPassword || data.currentPassword.length > 0, {
        message: t('common.form.passwordRequired', {}),
        path: ['currentPassword'],
      }),
    [user?.hasPassword],
  );

  const { form, handleSubmit, loading } = useAsyncForm<z.infer<typeof dashboardPasswordSchema>>({
    initialValues: {
      currentPassword: '',
      newPassword: '',
      confirmNewPassword: '',
    },
    schema,
    onSubmit: async ({ currentPassword, newPassword }) => {
      if (!user) return;

      await toastAction(updatePassword({ password: reauthPassword(user, currentPassword), newPassword }), {
        success: t('pages.account.account.containers.password.toast.updated', {}),
      });

      if (!user.hasPassword) {
        setUser({ ...user, hasPassword: true });
      }

      form.reset();
      modals.open('logOutOtherSessions');
    },
  });

  if (!user) {
    return <Spinner.Centered />;
  }

  return (
    <AccountCard
      title={t('pages.account.account.containers.password.title', {})}
      icon={faUserLock}
      order={ACCOUNT_CARD_ORDER.password}
      blocked={requireTwoFactorActivation}
    >
      <ConfirmationModal
        {...modals.bind('logOutOtherSessions')}
        title={t('pages.account.account.containers.password.modal.logOutOtherSessions.title', {})}
        confirm={t('pages.account.account.containers.password.button.logOutOthers', {})}
        onConfirmed={() =>
          toastAction(deleteSessions(), {
            success: ({ deleted }) =>
              t('pages.account.account.containers.password.modal.logOutOtherSessions.toast.deleted', {
                sessions: tItem('session', deleted),
              }),
            invalidate: [queryKeys.user.sessions.all()],
          }).then(modals.close)
        }
      >
        {t('pages.account.account.containers.password.modal.logOutOtherSessions.content', {}).md()}
      </ConfirmationModal>

      <form onSubmit={handleSubmit} className='h-full'>
        <Stack h='100%'>
          <ReauthFields
            label={t('common.form.currentPassword', {})}
            inputProps={form.getInputProps('currentPassword')}
          />
          <PasswordInput
            withAsterisk
            label={t('pages.account.account.containers.password.form.newPassword', {})}
            autoComplete='new-password'
            onGenerate={(password) => form.setFieldValue('confirmNewPassword', password)}
            {...form.getInputProps('newPassword')}
          />
          <PasswordInput
            withAsterisk
            label={t('pages.account.account.containers.password.form.confirmNewPassword', {})}
            autoComplete='new-password'
            {...form.getInputProps('confirmNewPassword')}
          />

          <Group mt='auto'>
            <Button type='submit' disabled={!form.isValid()} loading={loading}>
              {t('common.button.update', {})}
            </Button>
          </Group>
        </Stack>
      </form>
    </AccountCard>
  );
}
