import { faAt } from '@fortawesome/free-solid-svg-icons';
import { z } from 'zod';
import updateEmail from '@/api/me/account/updateEmail.ts';
import Button from '@/elements/buttons/Button.tsx';
import AccountCard, { ACCOUNT_CARD_ORDER, AccountCardProps } from '@/elements/containers/AccountCard.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import { dashboardEmailSchema } from '@/lib/schemas/dashboard.ts';
import { useAsyncForm } from '@/plugins/form/useAsyncForm.ts';
import { useHydrateForm } from '@/plugins/form/useHydrateForm.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type EmailFormValues = z.infer<typeof dashboardEmailSchema>;

export default function EmailContainer({ requireTwoFactorActivation }: AccountCardProps) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const { user, setUser } = useAuth();

  const { form, handleSubmit, loading } = useAsyncForm<EmailFormValues>({
    initialValues: {
      email: '',
    },
    schema: dashboardEmailSchema,
    onSubmit: async ({ email }) => {
      if (!user) return;

      const { pending } = await updateEmail({ email });

      if (pending) {
        addToast(t('pages.account.account.containers.email.toast.pending', { email }), 'success');
        form.setValues({ email: user.email });
      } else {
        addToast(t('pages.account.account.containers.email.toast.updated', {}), 'success');
        setUser({ ...user, email });
      }
      form.resetDirty();
    },
  });

  useHydrateForm(form, user, (user) => ({ email: user.email }), { key: (user) => user.email });

  if (!user) {
    return <Spinner.Centered />;
  }

  return (
    <AccountCard
      title={t('pages.account.account.containers.email.title', {})}
      icon={faAt}
      order={ACCOUNT_CARD_ORDER.email}
      blocked={requireTwoFactorActivation}
    >
      <form onSubmit={handleSubmit} className='h-full'>
        <Stack h='100%'>
          <TextInput
            withAsterisk
            label={t('pages.account.account.containers.email.form.newEmail', {})}
            autoComplete='email'
            {...form.getInputProps('email')}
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
