import { faGlobe } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { m } from 'motion/react';
import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { ContainerRegistry, makeComponentHookable } from 'shared';
import AppIcon from '@/elements/AppIcon.tsx';
import ContentContainer from '@/elements/containers/ContentContainer.tsx';
import Copyright from '@/elements/Copyright.tsx';
import ExtensionSlot from '@/elements/ExtensionSlot.tsx';
import Select from '@/elements/input/Select.tsx';
import { stepEase, StepMotionProvider } from '@/elements/motion/StepMotion.tsx';
import { useContainerAutoHeight } from '@/plugins/viewport/useContainerAutoHeight.ts';
import { useCurrentWindow } from '@/providers/CurrentWindowProvider.tsx';
import { useTranslations } from '@/providers/TranslationProvider.tsx';
import { useGlobalStore } from '@/stores/global.ts';
import { useRouteDirection } from './AuthMotion.tsx';

let introPlayed = false;

function AuthLanguageSelect({ className = '' }: { className?: string }) {
  const { t, language, setLanguage } = useTranslations();
  const settings = useGlobalStore((state) => state.settings);
  const languages = useGlobalStore((state) => state.languages);

  if (!settings.user.allowChangingLanguage || languages.length <= 1) return null;

  return (
    <div className={`flex items-center justify-center ${className}`}>
      <Select
        aria-label={t('common.form.language', {})}
        size='xs'
        variant='unstyled'
        data={languages.map((language) => ({
          label: new Intl.DisplayNames([language], { type: 'language' }).of(language) ?? language,
          value: language,
        }))}
        value={language}
        onChange={(value) => value && setLanguage(value)}
        leftSection={<FontAwesomeIcon icon={faGlobe} size='sm' aria-hidden='true' />}
        leftSectionWidth={20}
        className='w-36'
        styles={{
          input: {
            paddingLeft: 22,
            paddingRight: 18,
            color: 'var(--mantine-color-dimmed)',
            fontSize: 'var(--mantine-font-size-xs)',
            cursor: 'pointer',
          },
        }}
      />
    </div>
  );
}

export interface Props {
  title?: string;
  registry?: ContainerRegistry<Props>;
  children: ReactNode;
  /** Keeps a standalone page's layout while retaining the auth registry contract. */
  layout?: 'default' | 'login01';
}

function AuthWrapper(props: Props) {
  const modifiedProps = useMemo(() => {
    let currentProps = props;

    if (props.registry) {
      for (const interceptor of props.registry.propsInterceptors) {
        currentProps = interceptor(currentProps);
      }
    }

    return currentProps;
  }, [props]);

  const { title, registry, children, layout = 'default' } = modifiedProps;

  const settings = useGlobalStore((state) => state.settings);
  const authRegistry = window.extensionContext.extensionRegistry.pages.auth;
  const containerRef = useRef<HTMLDivElement>(null);
  const { getParent } = useCurrentWindow();
  const [playIntro] = useState(() => !introPlayed);
  const routeDirection = useRouteDirection();

  useEffect(() => {
    introPlayed = true;
  }, []);

  useContainerAutoHeight({
    containerRef,
    loading: false,
    getParent,
    layout: () => undefined,
    cssVariable: '--auth-page-height',
    useVisualViewportInset: true,
    deps: [getParent],
  });

  if (layout === 'login01') {
    return (
      <StepMotionProvider>
        <div className='auth-shadcn flex min-h-svh flex-col items-center justify-center gap-6 bg-background px-4 py-12'>
          <ExtensionSlot components={authRegistry.prependedComponents} name='auth-prepended' />
          <ExtensionSlot components={registry?.prependedComponents ?? []} name='prepended' props={modifiedProps} />

          {title && <h1 className='text-3xl font-bold mb-4'>{title}</h1>}
          <ExtensionSlot
            components={registry?.prependedContentComponents ?? []}
            name='prepended-content'
            props={modifiedProps}
          />

          {children}

          <ExtensionSlot
            components={registry?.appendedContentComponents ?? []}
            name='appended-content'
            props={modifiedProps}
          />

          <div className='flex w-full max-w-sm flex-col items-center gap-2 font-sans'>
            <Copyright className='text-center text-sm [&_a]:!font-sans [&_a]:!text-muted-foreground' />
            <AuthLanguageSelect />
          </div>

          <ExtensionSlot components={authRegistry.appendedComponents} name='auth-appended' />
        </div>
      </StepMotionProvider>
    );
  }

  return (
    <ContentContainer title={settings.app.name}>
      <StepMotionProvider>
        <div ref={containerRef} className='flex flex-col overflow-auto h-(--auth-page-height)'>
          <div className='m-auto flex flex-col items-center px-2 md:px-0 max-w-100 w-full'>
            <ExtensionSlot components={authRegistry.prependedComponents} name='auth-prepended' />
            <ExtensionSlot components={registry?.prependedComponents ?? []} name='prepended' props={modifiedProps} />

            <m.div
              className='mb-5 w-full sm:w-fit'
              initial={playIntro ? { opacity: 0, scale: 0.85, y: 8 } : false}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.5, ease: stepEase }}
            >
              <AppIcon className='w-full sm:w-fit' />
            </m.div>

            <m.div
              className='flex flex-col items-center w-full'
              initial={playIntro || routeDirection === 0 ? { opacity: 0, y: 14 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: playIntro ? 0.12 : 0, ease: stepEase }}
            >
              {title && <h1 className='text-3xl font-bold mb-4'>{title}</h1>}

              <ExtensionSlot
                components={registry?.prependedContentComponents ?? []}
                name='prepended-content'
                props={modifiedProps}
              />

              {children}

              <ExtensionSlot
                components={registry?.appendedContentComponents ?? []}
                name='appended-content'
                props={modifiedProps}
              />

              <AuthLanguageSelect className='mt-4' />

              <Copyright className='mt-4 text-sm' />
            </m.div>

            <ExtensionSlot components={authRegistry.appendedComponents} name='auth-appended' />
          </div>
        </div>
      </StepMotionProvider>
    </ContentContainer>
  );
}

export default makeComponentHookable(AuthWrapper);
