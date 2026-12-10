import { InputWrapper, Loader, mergeThemeOverrides, Stat, Tooltip } from '@mantine/core';
import { createRoot } from 'react-dom/client';
import { Extension, ExtensionContext } from 'shared';
import getIcons from '@/api/getIcons.ts';
import getSettings from '@/api/getSettings.ts';
import App from '@/App.tsx';
import { SpinnerLoader } from '@/elements/feedback/Spinner.tsx';
import { registerIconReplacements } from '@/lib/iconReplacements.ts';
import { preloadRouterForPath } from '@/routers/routerImports.ts';
import { registerAssetReloadHandler } from '@/stores/assetReload.ts';
import { useGlobalStore } from '@/stores/global.ts';
import { registerThemeVariant } from '@/stores/themeVariant.ts';

import.meta.glob('../extensions/*/src/app.css', { eager: true });

import '@/app.css';

const extensionModulesTs = import.meta.glob('../extensions/*/src/index.ts', { eager: true });
const extensionModulesTsx = import.meta.glob('../extensions/*/src/index.tsx', { eager: true });
const extensions: Extension[] = [];

for (const [path, module] of Object.entries({ ...extensionModulesTs, ...extensionModulesTsx })) {
  const identifier = path.split('/')[2];
  if (identifier === 'shared') continue;

  if (module && typeof module === 'object' && 'default' in module && module.default instanceof Extension) {
    module.default.packageName = identifier.replaceAll('_', '.');
    extensions.push(module.default);
  } else {
    console.error('Invalid frontend module', identifier, module);
  }
}

const baseTheme = {
  cursorType: 'pointer' as const,
  components: {
    InputWrapper: InputWrapper.extend({
      styles: (_theme, props) =>
        props.description && props.description === props.error ? { description: { display: 'none' } } : {},
    }),
    Loader: Loader.extend({
      defaultProps: {
        loaders: { ...Loader.defaultLoaders, panel: SpinnerLoader },
        type: 'panel',
      },
    }),
    Stat: Stat.extend({
      vars: (_theme, props) => ({
        root: props.size === 'xs' ? { '--stat-label-fz': 'var(--mantine-font-size-sm)' } : {},
      }),
      styles: { label: { fontWeight: 500 } },
    }),
    Tooltip: Tooltip.extend({
      styles: { tooltip: { '--code-bg': 'color-mix(in srgb, currentColor 15%, transparent)' } },
    }),
  },
};

registerAssetReloadHandler();

const root = document.getElementById('root');

if (!root) {
  document.body.innerHTML = 'Failed to load application: Root element not found (???)';
  throw new Error('Root element not found');
}

function setExtensionStylesEnabled(isEnabled: (identifier: string) => boolean) {
  for (const link of document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')) {
    const identifier = link.href.match(/\/extension-([^./]+)\.[^./]+\.css$/)?.[1];

    if (identifier) {
      link.disabled = !isEnabled(identifier);
    }
  }

  for (const style of document.querySelectorAll<HTMLStyleElement>('style[data-vite-dev-id]')) {
    const identifier = style.dataset.viteDevId?.match(/(?:frontend\/extensions|backend-extensions)\/([^/]+)\//)?.[1];

    if (identifier && style.sheet) {
      style.sheet.disabled = !isEnabled(identifier);
    }
  }
}

const renderedInactiveExtensions = document
  .querySelector<HTMLMetaElement>('meta[name="inactive-extensions"]')
  ?.content.split(',')
  .filter(Boolean);

setExtensionStylesEnabled((identifier) => renderedInactiveExtensions?.includes(identifier) === false);

(async () => {
  preloadRouterForPath(window.location.pathname);

  let disabled: string[] = [];
  let settingsLoaded = false;

  const icons = getIcons()
    .then((icons) => useGlobalStore.getState().setIcons(icons))
    .catch((err) => console.error('Failed to load icons, falling back to default icons:', err));

  try {
    const settings = await getSettings();

    disabled = settings.disabledExtensions;
    useGlobalStore.getState().setSettings(settings);
    useGlobalStore.getState().setTimeOffset(Date.now() - new Date(settings.time).getTime());
    settingsLoaded = true;
  } catch (err) {
    console.error('Failed to load settings, assuming no extensions are disabled:', err);
  }

  await icons;

  const disabledIdentifiers = disabled.map((packageName) => packageName.replaceAll('.', '_'));
  const isEnabled = (identifier: string) => !disabledIdentifiers.includes(identifier);

  setExtensionStylesEnabled(isEnabled);
  import.meta.hot?.on('vite:afterUpdate', () => setExtensionStylesEnabled(isEnabled));

  window.extensionContext = new ExtensionContext(
    extensions.filter((extension) => !disabled.includes(extension.packageName)),
  );

  registerIconReplacements();
  await registerThemeVariant();

  createRoot(root!).render(
    <App
      theme={mergeThemeOverrides(baseTheme, window.extensionContext.getMantineTheme())}
      cssVariablesResolver={window.extensionContext.getMantineCssResolver()}
      settingsLoaded={settingsLoaded}
    />,
  );
})();
