import { faUser } from '@fortawesome/free-solid-svg-icons';
import { z } from 'zod';
import updateAccount from '@/api/me/account/updateAccount.ts';
import Button from '@/elements/buttons/Button.tsx';
import AccountCard, { ACCOUNT_CARD_ORDER, AccountCardProps } from '@/elements/containers/AccountCard.tsx';
import Select from '@/elements/input/Select.tsx';
import TextInput from '@/elements/input/TextInput.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import { dashboardAccountSchema } from '@/lib/schemas/dashboard.ts';
import { fullUserSchema } from '@/lib/schemas/user.ts';
import { useAsyncForm } from '@/plugins/form/useAsyncForm.ts';
import { useHydrateForm } from '@/plugins/form/useHydrateForm.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';

type AccountFormValues = z.infer<typeof dashboardAccountSchema>;

const toFormValues = (user: z.infer<typeof fullUserSchema>): AccountFormValues => ({
  username: user.username,
  nameFirst: user.nameFirst ?? '',
  nameLast: user.nameLast ?? '',
  language: user.language,
});

export default function AccountContainer({ requireTwoFactorActivation }: AccountCardProps) {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const { user, setUser } = useAuth();
  const languages = useGlobalStore((state) => state.languages);
  const allowChangingLanguage = useGlobalStore((state) => state.settings.user.allowChangingLanguage);

  const { form, handleSubmit, loading } = useAsyncForm<AccountFormValues>({
    initialValues: {
      username: '',
      nameFirst: '',
      nameLast: '',
      language: '',
    },
    schema: dashboardAccountSchema,
    onSubmit: async (values) => {
      await updateAccount(values);
      addToast(t('pages.account.account.containers.account.toast.updated', {}), 'success');

      form.resetDirty();
      setUser({ ...user!, ...values });
    },
  });

  useHydrateForm(form, user, toFormValues, {
    key: (user) => `${user.username}|${user.nameFirst}|${user.nameLast}|${user.language}`,
  });

  return (
    <AccountCard
      title={t('pages.account.account.containers.account.title', {})}
      icon={faUser}
      order={ACCOUNT_CARD_ORDER.account}
      blocked={requireTwoFactorActivation}
    >
      <form onSubmit={handleSubmit} className='h-full'>
        <Stack h='100%'>
          <Group grow>
            <TextInput
              label={t('common.form.firstName', {})}
              autoComplete='given-name'
              {...form.getInputProps('nameFirst')}
            />
            <TextInput
              label={t('common.form.lastName', {})}
              autoComplete='family-name'
              {...form.getInputProps('nameLast')}
            />
          </Group>
          <Group grow>
            <TextInput
              withAsterisk
              label={t('common.form.username', {})}
              autoComplete='username'
              {...form.getInputProps('username')}
            />
            {allowChangingLanguage && (
              <Select
                withAsterisk
                label={t('common.form.language', {})}
                data={languages.map((language) => ({
                  label: new Intl.DisplayNames([language], { type: 'language' }).of(language) ?? language,
                  value: language,
                }))}
                {...form.getInputProps('language')}
              />
            )}
          </Group>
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
