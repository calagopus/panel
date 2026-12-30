import {
  faCheck,
  faCloud,
  faCloudArrowUp,
  faDesktop,
  faRotateLeft,
  faSpinner,
  faTriangleExclamation,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Fragment, ReactNode } from 'react';
import ActionIcon from '@/elements/buttons/ActionIcon.tsx';
import Button from '@/elements/buttons/Button.tsx';
import UnstyledButton from '@/elements/buttons/UnstyledButton.tsx';
import Icon, { type IconLike } from '@/elements/data-display/Icon.tsx';
import Menu from '@/elements/overlays/Menu.tsx';
import Tooltip from '@/elements/overlays/Tooltip.tsx';
import { UserSettingValue } from '@/lib/schemas/user/settings.ts';
import {
  clearUserSettingOverride,
  overrideUserSettingLocally,
  pushUserSettingToAccount,
  UserSettingScope,
  useUserSettingScope,
  useUserSettingSyncStatus,
  useUserSettingsLoaded,
} from '@/lib/userSettings.ts';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { useToast } from '@/providers/ToastProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

export interface UserSettingScopeAction {
  id: 'account' | 'device' | 'useAccountValue' | 'saveToAccount';
  icon: IconLike;
  label: string;
  active: boolean;
  dividerBefore: boolean;
  onClick: () => void;
}

export function useUserSettingScopeActions(
  settingKey: string,
  value: UserSettingValue,
): { scope: UserSettingScope; available: boolean; actions: UserSettingScopeAction[] } {
  const { t } = useTranslations();
  const { addToast } = useToast();
  const { impersonating } = useAuth();
  const scope = useUserSettingScope(settingKey);
  const loaded = useUserSettingsLoaded();

  const saveToAccount = async () => {
    try {
      await pushUserSettingToAccount(settingKey);
      addToast(t('common.settingScope.toast.saved', {}), 'success');
    } catch {
      addToast(t('common.settingScope.toast.saveFailed', {}), 'error');
    }
  };

  const actions: UserSettingScopeAction[] = [
    {
      id: 'account',
      icon: faCloud,
      label: t('common.settingScope.account', {}),
      active: scope === 'account',
      dividerBefore: false,
      onClick: () => clearUserSettingOverride(settingKey),
    },
    {
      id: 'device',
      icon: faDesktop,
      label: t('common.settingScope.device', {}),
      active: scope === 'device',
      dividerBefore: false,
      onClick: () => overrideUserSettingLocally(settingKey, value),
    },
  ];

  if (scope === 'device') {
    actions.push(
      {
        id: 'useAccountValue',
        icon: faRotateLeft,
        label: t('common.settingScope.useAccountValue', {}),
        active: false,
        dividerBefore: true,
        onClick: () => clearUserSettingOverride(settingKey),
      },
      {
        id: 'saveToAccount',
        icon: faCloudArrowUp,
        label: t('common.settingScope.saveToAccount', {}),
        active: false,
        dividerBefore: false,
        onClick: saveToAccount,
      },
    );
  }

  return { scope, available: loaded && !impersonating, actions };
}

export function UserSettingScopeIcon({ settingKey }: { settingKey: string }) {
  const scope = useUserSettingScope(settingKey);
  const status = useUserSettingSyncStatus(settingKey);

  switch (status) {
    case 'saving':
      return <FontAwesomeIcon icon={faSpinner} spin fixedWidth />;
    case 'saved':
      return <FontAwesomeIcon icon={faCheck} fixedWidth color='var(--mantine-color-green-text)' />;
    case 'retrying':
      return <FontAwesomeIcon icon={faTriangleExclamation} fixedWidth color='var(--mantine-color-yellow-text)' />;
    case 'failed':
      return <FontAwesomeIcon icon={faTriangleExclamation} fixedWidth color='var(--mantine-color-red-text)' />;
    default:
      return <FontAwesomeIcon icon={scope === 'device' ? faDesktop : faCloud} fixedWidth />;
  }
}

export default function UserSettingScopeMenu({
  settingKey,
  value,
  withinPortal = true,
  button = false,
  children,
}: {
  settingKey: string;
  value: UserSettingValue;
  withinPortal?: boolean;
  button?: boolean;
  children?: ReactNode;
}) {
  const { t } = useTranslations();
  const { scope, available, actions } = useUserSettingScopeActions(settingKey, value);
  const status = useUserSettingSyncStatus(settingKey);

  const statusLabel = {
    saving: t('common.settingScope.status.saving', {}),
    saved: t('common.settingScope.status.saved', {}),
    retrying: t('common.settingScope.status.retrying', {}),
    failed: t('common.settingScope.status.failed', {}),
  };
  const scopeLabel =
    scope === 'device' ? t('common.settingScope.tooltip.device', {}) : t('common.settingScope.tooltip.account', {});

  return (
    <span
      className='inline-flex align-middle'
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <Menu withinPortal={withinPortal} position='bottom-end' shadow='md' disabled={!available}>
        <Menu.Target>
          <Tooltip label={status ? statusLabel[status] : scopeLabel}>
            {children ? (
              button ? (
                <Button
                  h={32}
                  size='compact-sm'
                  variant='default'
                  disabled={!available}
                  c={scope === 'device' ? 'blue' : undefined}
                >
                  {children}
                </Button>
              ) : (
                <UnstyledButton className='relative' disabled={!available} c={scope === 'device' ? 'blue' : undefined}>
                  {children}
                  {status && (
                    <span className='absolute -top-1.5 -right-2 text-[8px] leading-none pointer-events-none'>
                      <UserSettingScopeIcon settingKey={settingKey} />
                    </span>
                  )}
                </UnstyledButton>
              )
            ) : (
              <ActionIcon size='xs' variant='subtle' color={scope === 'device' ? 'blue' : 'gray'} disabled={!available}>
                <UserSettingScopeIcon settingKey={settingKey} />
              </ActionIcon>
            )}
          </Tooltip>
        </Menu.Target>
        <Menu.Dropdown>
          {actions.map((action) => (
            <Fragment key={action.id}>
              {action.dividerBefore && <Menu.Divider />}
              <Menu.Item
                leftSection={<Icon icon={action.icon} />}
                rightSection={action.active && <FontAwesomeIcon icon={faCheck} size='sm' />}
                disabled={action.active}
                onClick={action.onClick}
              >
                {action.label}
              </Menu.Item>
            </Fragment>
          ))}
        </Menu.Dropdown>
      </Menu>
    </span>
  );
}
