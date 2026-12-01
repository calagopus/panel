import { faRightToBracket } from '@fortawesome/free-solid-svg-icons';
import AccountCard, { ACCOUNT_CARD_ORDER, AccountCardProps } from '@/elements/containers/AccountCard.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import PasswordLoginToggleButton from './actions/PasswordLoginToggleButton.tsx';

export default function PasswordLoginContainer({ requireTwoFactorActivation }: AccountCardProps) {
  const { t } = useTranslations();
  const { user } = useAuth();
  const passwordLoginEnabled = useGlobalStore((state) => state.settings.app.passwordLoginEnabled);

  if (!user!.hasPassword || !passwordLoginEnabled) return null;

  return (
    <AccountCard
      title={t('pages.account.account.containers.passwordLogin.title', {})}
      icon={faRightToBracket}
      order={ACCOUNT_CARD_ORDER.passwordLogin}
      blocked={requireTwoFactorActivation}
    >
      <Stack h='100%'>
        {user!.passwordLoginDisabled
          ? t('pages.account.account.containers.passwordLogin.disabled', {}).md()
          : t('pages.account.account.containers.passwordLogin.enabled', {}).md()}

        <div className='mt-auto'>
          <PasswordLoginToggleButton />
        </div>
      </Stack>
    </AccountCard>
  );
}
