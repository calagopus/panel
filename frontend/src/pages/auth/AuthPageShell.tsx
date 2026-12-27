import { useComputedColorScheme } from '@mantine/core';
import * as React from 'react';
import { resolveAppIcon } from '@/lib/branding.ts';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import { useRelativePageStore } from '@/stores/relativePage.ts';

function BrandMark({ className }: { className?: string }) {
  const settings = useGlobalStore((state) => state.settings);
  const isLight = useComputedColorScheme('dark') === 'light';
  const icon = resolveAppIcon(settings.app, isLight);

  return <img src={icon} alt='' className={className} />;
}

interface AuthPageShellProps {
  slot: string;
  title: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export default function AuthPageShell({ slot, title, children, footer }: AuthPageShellProps) {
  const settings = useGlobalStore((state) => state.settings);
  const { t } = useTranslations();
  const setTitle = useRelativePageStore((state) => state.setTitle);

  React.useEffect(() => {
    setTitle(settings.app.name);
  }, [settings.app.name, setTitle]);

  return (
    <section data-slot={slot} className='auth-shadcn flex w-full flex-col items-center gap-6 bg-background'>
      <a href='/' aria-label={t('pages.auth.login.homeLabel', { name: settings.app.name })} className='text-foreground'>
        <BrandMark className='size-9 object-contain' />
      </a>

      <h1 className='text-2xl font-semibold tracking-tight'>{title}</h1>

      <div className='flex w-full max-w-sm flex-col gap-4'>
        {children}
        {footer}
      </div>
    </section>
  );
}
