import { faShieldHalved } from '@fortawesome/free-solid-svg-icons';
import { useCountdown } from '@mantine/hooks';
import { useQueryClient } from '@tanstack/react-query';
import type { ReauthenticationLevel } from '@/lib/auth/reauthentication.ts';
import endReauthentication from '@/api/me/account/reauthentication/endReauthentication.ts';
import Alert from '@/elements/feedback/Alert.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import RollingDuration from '@/elements/time/RollingDuration.tsx';
import { queryKeys } from '@/lib/queryKeys.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';

interface ReauthenticationAlertProps {
  level: ReauthenticationLevel;
  expires: Date;
}

export default function ReauthenticationAlert({ level, expires }: ReauthenticationAlertProps) {
  const { t, tReact } = useTranslations();
  const queryClient = useQueryClient();
  const timeOffset = useGlobalStore((state) => state.timeOffset);

  const refresh = () => queryClient.invalidateQueries({ queryKey: queryKeys.user.reauthentication.all() });

  const { count } = useCountdown({ targetDate: expires.getTime() + timeOffset, onComplete: refresh });

  if (count <= 0) {
    return null;
  }

  return (
    <Tooltip
      unwrapped
      label={
        level === 'full' ? t('elements.reauthentication.alert.full', {}) : t('elements.reauthentication.alert.any', {})
      }
      multiline
      maw={260}
    >
      <Alert
        className='mb-2'
        icon={faShieldHalved}
        color='green'
        withCloseButton
        closeButtonLabel={t('elements.reauthentication.alert.end', {})}
        onClose={() => endReauthentication().finally(refresh)}
      >
        {tReact('elements.reauthentication.alert.label', {
          time: (
            <span className='font-semibold'>
              <RollingDuration milliseconds={count} />
            </span>
          ),
        })}
      </Alert>
    </Tooltip>
  );
}
