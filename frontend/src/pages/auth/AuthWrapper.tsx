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

  const { t, language, setLanguage } = useTranslations();
  const settings = useGlobalStore((state) => state.settings);
  const languages = useGlobalStore((state) => state.languages);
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
    const hasExtensions =
      authRegistry.prependedComponents.length > 0 ||
      authRegistry.appendedComponents.length > 0 ||
      (registry?.propsInterceptors.length ?? 0) > 0 ||
      (registry?.prependedComponents.length ?? 0) > 0 ||
      (registry?.prependedContentComponents.length ?? 0) > 0 ||
      (registry?.appendedContentComponents.length ?? 0) > 0;

    return (
      <StepMotionProvider>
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

        {/* Login 01 owns its footer by default. Extensions can opt into the
            legacy auth chrome without changing the standalone design. */}
        {hasExtensions && (
          <>
            {settings.user.allowChangingLanguage && languages.length > 1 && (
              <Select
                className='mt-4'
                size='xs'
                aria-label={t('common.form.language', {})}
                leftSection={<FontAwesomeIcon icon={faGlobe} size='sm' />}
                data={languages.map((language) => ({
                  label: new Intl.DisplayNames([language], { type: 'language' }).of(language) ?? language,
                  value: language,
                }))}
                value={language}
                onChange={(value) => value && setLanguage(value)}
              />
            )}
            <Copyright className='mt-4 text-sm' />
          </>
        )}

        <ExtensionSlot components={authRegistry.appendedComponents} name='auth-appended' />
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

              {settings.user.allowChangingLanguage && languages.length > 1 && (
                <Select
                  className='mt-4'
                  size='xs'
                  aria-label={t('common.form.language', {})}
                  leftSection={<FontAwesomeIcon icon={faGlobe} size='sm' />}
                  data={languages.map((language) => ({
                    label: new Intl.DisplayNames([language], { type: 'language' }).of(language) ?? language,
                    value: language,
                  }))}
                  value={language}
                  onChange={(value) => value && setLanguage(value)}
                />
              )}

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
