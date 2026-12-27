import { useComputedColorScheme } from '@mantine/core';
import classNames from 'classnames';
import { makeComponentHookable } from 'shared';
import { resolveAppBanner, resolveAppIcon } from '@/lib/branding.ts';
import { useGlobalStore } from '@/stores/global.ts';

function AppIcon({ className }: { className?: string }) {
  const settings = useGlobalStore((state) => state.settings);
  const isLight = useComputedColorScheme('dark') === 'light';
  const banner = resolveAppBanner(settings.app, isLight);
  const icon = resolveAppIcon(settings.app, isLight);

  return banner ? (
    <div className={classNames('w-full mt-1 select-none', className)}>
      <img src={banner} className='w-full h-auto' alt={settings.app.name} />
    </div>
  ) : (
    <div className={classNames('h-16 w-full flex flex-row items-center justify-between mt-1 select-none', className)}>
      <img src={icon} className='h-12 w-12' alt='' />
      <h1 className='grow text-md font-bold! ml-2'>{settings.app.name}</h1>
    </div>
  );
}

export default makeComponentHookable(AppIcon);
