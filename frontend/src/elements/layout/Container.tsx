import { faUserCheck } from '@fortawesome/free-solid-svg-icons';
import { ReactNode, useCallback, useMemo, useState } from 'react';
import { makeComponentHookable } from 'shared';
import Copyright from '@/elements/Copyright.tsx';
import DismissibleAnnouncementAlert from '@/elements/DismissibleAnnouncementAlert.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import { useAuth } from '@/providers/AuthProvider.tsx';
import { FooterVisibilityContext } from '@/providers/contexts/footerVisibilityContext.ts';
import { useCurrentWindow } from '@/providers/CurrentWindowProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';

interface LayoutProps {
  children: ReactNode;
  isNormal: boolean;
}

function Container({ children, isNormal }: LayoutProps) {
  const { t } = useTranslations();
  const { impersonating } = useAuth();
  const { id } = useCurrentWindow();
  const announcements = useGlobalStore((state) => state.announcements);
  const serverName = useGlobalStore((state) => state.serverName);

  const [footerHiders, setFooterHiders] = useState(0);
  const hideFooter = useCallback(() => {
    setFooterHiders((count) => count + 1);

    let released = false;
    return () => {
      if (released) return;
      released = true;
      setFooterHiders((count) => count - 1);
    };
  }, []);
  const footerVisibility = useMemo(() => ({ hideFooter }), [hideFooter]);

  return (
    <FooterVisibilityContext.Provider value={footerVisibility}>
      <div
        className={
          isNormal
            ? 'flex flex-col justify-between min-w-full h-full'
            : 'flex flex-col justify-between h-full overflow-auto'
        }
      >
        <div>
          {impersonating && (
            <Alert icon={faUserCheck} color='yellow' className='mt-2 mx-4 lg:mx-6'>
              {t('elements.container.alert.impersonating', {})}
            </Alert>
          )}
          {!id &&
            announcements.map((announcement) => (
              <DismissibleAnnouncementAlert key={announcement.uuid} announcement={announcement} />
            ))}

          {children}
        </div>
        {footerHiders === 0 && (
          <div className='my-2 ml-auto mr-4 lg:mr-6 flex flex-col items-end'>
            {serverName && (
              <span className='text-xs text-(--mantine-color-dimmed)'>
                {t('elements.container.connectedTo', { name: serverName })}
              </span>
            )}
            <Copyright className='justify-end' />
          </div>
        )}
      </div>
    </FooterVisibilityContext.Provider>
  );
}

export default makeComponentHookable(Container);
