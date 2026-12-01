import { z } from 'zod';
import ActionBar from '@/elements/ActionBar.tsx';
import Button from '@/elements/buttons/Button.tsx';
import { serverPowerAction } from '@/lib/schemas/server/server.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

type PowerAction = z.infer<typeof serverPowerAction>;

const actions: { action: PowerAction; color: string }[] = [
  { action: 'start', color: 'green' },
  { action: 'restart', color: 'gray' },
  { action: 'stop', color: 'red' },
];

interface ServerPowerActionBarProps {
  selectedCount: number;
  onClear: () => void;
  onAction: (action: PowerAction) => void;
  loading: PowerAction | null;
}

export default function ServerPowerActionBar({ selectedCount, onClear, onAction, loading }: ServerPowerActionBarProps) {
  const { t } = useTranslations();

  return (
    <ActionBar opened={selectedCount > 0}>
      {actions.map(({ action, color }) => (
        <Button
          key={action}
          color={color}
          onClick={() => onAction(action)}
          loading={loading === action}
          disabled={loading !== null && loading !== action}
        >
          {t(`common.enum.serverPowerAction.${action}`, {})} ({selectedCount})
        </Button>
      ))}
      <Button variant='default' onClick={onClear}>
        {t('common.button.cancel', {})}
      </Button>
    </ActionBar>
  );
}
