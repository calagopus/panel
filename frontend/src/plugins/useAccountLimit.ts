import type { ItemKey } from '@/plugins/selection/useBulkAction.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';

type UserSettings = ReturnType<typeof useGlobalStore.getState>['settings']['user'];
type LimitSetting = { [K in keyof UserSettings]: K extends `max${string}Count` ? K : never }[keyof UserSettings];

interface UseAccountLimitOptions {
  setting: LimitSetting;
  total: number | undefined;
  itemKey: ItemKey;
  scope?: 'account' | 'team';
  usage?: 'created' | 'invited';
}

export interface AccountLimit {
  max: number;
  atLimit: boolean;
  subtitle: string;
  tooltip: string;
}

export function useAccountLimit({
  setting,
  total,
  itemKey,
  scope = 'account',
  usage = 'created',
}: UseAccountLimitOptions): AccountLimit {
  const { t, tItem } = useTranslations();
  const max = useGlobalStore((state) => state.settings.user[setting]);

  return {
    max,
    atLimit: (total ?? 0) >= max,
    subtitle: t(`common.label.limitUsage.${usage}`, { current: total ?? (usage === 'invited' ? '...' : 0), max }),
    tooltip: t(`common.tooltip.limitReached.${scope}`, { items: tItem(itemKey, max) }),
  };
}
