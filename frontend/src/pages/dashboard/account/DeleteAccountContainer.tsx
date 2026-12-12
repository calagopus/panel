import { faUserXmark } from '@fortawesome/free-solid-svg-icons';
import AccountCard, { ACCOUNT_CARD_ORDER, AccountCardProps } from '@/elements/containers/AccountCard.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import DeleteAccountButton from './actions/DeleteAccountButton.tsx';

export default function DeleteAccountContainer({ requireTwoFactorActivation }: AccountCardProps) {
  const { t } = useTranslations();
  const allowDeletingAccount = useGlobalStore((state) => state.settings.user.allowDeletingAccount);

  if (!allowDeletingAccount) return null;

  return (
    <AccountCard
      title={t('pages.account.account.containers.deleteAccount.title', {})}
      icon={faUserXmark}
      order={ACCOUNT_CARD_ORDER.deleteAccount}
      blocked={requireTwoFactorActivation}
    >
      <Stack h='100%'>
        {t('pages.account.account.containers.deleteAccount.description', {})}

        <div className='mt-auto'>
          <DeleteAccountButton />
        </div>
      </Stack>
    </AccountCard>
  );
}
