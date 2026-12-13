import { useCountdown } from '@mantine/hooks';
import Button from '@/elements/buttons/Button.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export const RESEND_CODE_COOLDOWN = 60_000;

interface ResendCodeButtonProps {
  resendAt?: number;
  loading: boolean;
  onClick: () => void;
}

export default function ResendCodeButton({ resendAt, loading, onClick }: ResendCodeButtonProps) {
  const { t } = useTranslations();
  const { count } = useCountdown({ targetDate: resendAt });

  return (
    <Button variant='subtle' onClick={onClick} loading={loading} disabled={count > 0} size='md' fullWidth>
      {count > 0
        ? t('common.button.resendCodeIn', {
            seconds: String(Math.ceil(count / 1000)),
          })
        : t('common.button.resendCode', {})}
    </Button>
  );
}
