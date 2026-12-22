import { faSliders } from '@fortawesome/free-solid-svg-icons';
import { z } from 'zod';
import AccountCard, { ACCOUNT_CARD_ORDER, AccountCardProps } from '@/elements/containers/AccountCard.tsx';
import Select from '@/elements/input/Select.tsx';
import Switch from '@/elements/input/Switch.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import UserSettingScopeMenu from '@/elements/UserSettingScopeMenu.tsx';
import { isAdmin } from '@/lib/auth/permissions.ts';
import { mappingToSelectData, userToastPositionLabelMapping } from '@/lib/enums.ts';
import { userToastPosition } from '@/lib/schemas/user.ts';
import { ANIMATIONS_KEY, useAnimations } from '@/plugins/motion/useAnimations.ts';
import { ADMIN_LINKS_AT_BOTTOM_KEY, useAdminLinksAtBottom } from '@/plugins/navigation/useAdminLinksAtBottom.ts';
import { REDACT_ADDRESSES_KEY, useRedactAddresses } from '@/plugins/privacy/useRedactAddresses.ts';
import { START_ON_GROUPED_SERVERS_KEY, useStartOnGroupedServers } from '@/plugins/server/useStartOnGroupedServers.ts';
import { TOAST_POSITION_KEY, useToastPosition } from '@/plugins/toast/useToastPosition.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function PreferencesContainer({ requireTwoFactorActivation }: AccountCardProps) {
  const { t } = useTranslations();
  const { user } = useAuth();

  const [toastPosition, setToastPosition] = useToastPosition();
  const [startOnGroupedServers, setStartOnGroupedServers] = useStartOnGroupedServers();
  const [redactAddresses, setRedactAddresses] = useRedactAddresses();
  const [animations, setAnimations] = useAnimations();
  const [adminLinksAtBottom, setAdminLinksAtBottom] = useAdminLinksAtBottom();

  return (
    <AccountCard
      title={t('pages.account.account.containers.preferences.title', {})}
      icon={faSliders}
      order={ACCOUNT_CARD_ORDER.preferences}
      blocked={requireTwoFactorActivation}
    >
      <Stack>
        <Select
          label={
            <>
              {t('pages.account.account.containers.preferences.form.toastPosition', {})}&nbsp;
              <UserSettingScopeMenu settingKey={TOAST_POSITION_KEY} value={toastPosition} />
            </>
          }
          data={mappingToSelectData(userToastPositionLabelMapping)}
          value={toastPosition}
          onChange={(value) => value && setToastPosition(value as z.infer<typeof userToastPosition>)}
        />
        <Switch
          label={
            <>
              {t('pages.account.account.containers.preferences.form.startOnGroupedServers', {})}&nbsp;
              <UserSettingScopeMenu settingKey={START_ON_GROUPED_SERVERS_KEY} value={startOnGroupedServers} />
            </>
          }
          checked={startOnGroupedServers}
          onChange={(e) => setStartOnGroupedServers(e.target.checked)}
        />
        <Switch
          label={
            <>
              {t('pages.account.account.containers.preferences.form.redactAddresses', {})}&nbsp;
              <UserSettingScopeMenu settingKey={REDACT_ADDRESSES_KEY} value={redactAddresses} />
            </>
          }
          checked={redactAddresses}
          onChange={(e) => setRedactAddresses(e.target.checked)}
        />
        <Switch
          label={
            <>
              {t('pages.account.account.containers.preferences.form.animations', {})}&nbsp;
              <UserSettingScopeMenu settingKey={ANIMATIONS_KEY} value={animations} />
            </>
          }
          checked={animations}
          onChange={(e) => setAnimations(e.target.checked)}
        />
        {isAdmin(user) && (
          <Switch
            label={
              <>
                {t('pages.account.account.containers.preferences.form.adminLinksAtBottom', {})}&nbsp;
                <UserSettingScopeMenu settingKey={ADMIN_LINKS_AT_BOTTOM_KEY} value={adminLinksAtBottom} />
              </>
            }
            checked={adminLinksAtBottom}
            onChange={(e) => setAdminLinksAtBottom(e.target.checked)}
          />
        )}
      </Stack>
    </AccountCard>
  );
}
