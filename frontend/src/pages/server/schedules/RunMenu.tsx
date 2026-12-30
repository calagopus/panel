import { ReactNode } from 'react';
import Menu from '@/elements/overlays/Menu.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';

interface RunMenuProps {
  position: 'top' | 'bottom-end';
  children: ReactNode;
  onRun: (skipCondition: boolean) => void;
}

export default function RunMenu({ position, children, onRun }: RunMenuProps) {
  const { t } = useTranslations();

  return (
    <Menu position={position} withinPortal>
      <Menu.Target>{children}</Menu.Target>
      <Menu.Dropdown>
        <Menu.Item onClick={() => onRun(false)}>
          {t('pages.server.schedules.button.runNowWithConditions', {})}
        </Menu.Item>
        <Menu.Item onClick={() => onRun(true)}>
          {t('pages.server.schedules.button.runNowIgnoreConditions', {})}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}
