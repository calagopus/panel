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
import {
  DEFAULT_SERVERS_TAB_KEY,
  type ServersTab,
  useDefaultServersTab,
} from '@/plugins/server/useDefaultServersTab.ts';
import { TOAST_POSITION_KEY, useToastPosition } from '@/plugins/toast/useToastPosition.ts';
import { useAdminCan } from '@/plugins/usePermissions.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export default function PreferencesContainer({ requireTwoFactorActivation }: AccountCardProps) {
  const { t } = useTranslations();
  const { user } = useAuth();

  const [toastPosition, setToastPosition] = useToastPosition();
  const [defaultServersTab, setDefaultServersTab] = useDefaultServersTab();
  const canReadOthers = useAdminCan('servers.read');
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
        <Select
          label={
            <>
              {t('pages.account.account.containers.preferences.form.defaultServersTab', {})}&nbsp;
              <UserSettingScopeMenu settingKey={DEFAULT_SERVERS_TAB_KEY} value={defaultServersTab} />
            </>
          }
          data={[
            { value: 'all', label: t('pages.account.home.tabs.allServers.title', {}) },
            { value: 'grouped', label: t('pages.account.home.tabs.groupedServers.title', {}) },
            ...(canReadOthers ? [{ value: 'others', label: t('pages.account.home.tabs.otherServers.title', {}) }] : []),
          ]}
          value={defaultServersTab}
          onChange={(value) => value && setDefaultServersTab(value as ServersTab)}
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
