import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, type Plugin } from 'vite';

const VIRTUAL_ID = 'virtual:calagopus-vscode-extension';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

const PACKAGE_DIR = path.resolve(import.meta.dirname, '../vscode-editor');
const packageRequire = createRequire(path.join(PACKAGE_DIR, 'package.json'));

const WEB_DIR = path.join(PACKAGE_DIR, 'src/extension');
const EXTENSION_DIR = path.dirname(packageRequire.resolve('calagopus-vscode-extension/package.json'));
const HOST_IFRAME = path.join(
  path.dirname(packageRequire.resolve('@codingame/monaco-vscode-extensions-service-override')),
  'vscode/src/vs/workbench/services/extensions/worker/webWorkerExtensionHostIframe.html',
);

const REMOVED_COMMANDS = new Set(['calagopus.signIn', 'calagopus.signOut', 'calagopus.updatePermissions']);

interface Asset {
  fileName: string;
  source: string | Buffer;
  contentType: string;
}

interface ExtensionAssets {
  extension: Asset;
  icon: Asset;
  hostIframe: Asset;
}

function hashedAsset(name: string, extension: string, contentType: string, source: string | Buffer): Asset {
  const hash = createHash('sha256').update(source).digest('hex').slice(0, 12);

  return { fileName: `assets/${name}.${hash}.${extension}`, source, contentType };
}

async function bundleExtension(): Promise<string> {
  const replacements = new Map([
    [path.join(EXTENSION_DIR, 'src/session.ts'), path.join(WEB_DIR, 'session.ts')],
    ['ws', path.join(WEB_DIR, 'ws.ts')],
  ]);

  const result = await build({
    configFile: false,
    envDir: false,
    publicDir: false,
    logLevel: 'warn',
    plugins: [
      {
        name: 'calagopus-vscode-web-replacements',
        enforce: 'pre',
        resolveId(source, importer) {
          const target = source.startsWith('.') && importer ? path.resolve(path.dirname(importer), source) : source;
          return replacements.get(target);
        },
      },
    ],
    resolve: {
      alias: [
        { find: /^calagopus-extension\//, replacement: `${EXTENSION_DIR}/src/` },
        { find: /^node:events$/, replacement: fileURLToPath(import.meta.resolve('events/')) },
      ],
    },
    build: {
      write: false,
      target: 'es2022',
      minify: true,
      lib: { entry: path.join(WEB_DIR, 'main.ts'), formats: ['cjs'], fileName: 'extension' },
      rolldownOptions: { external: ['vscode'] },
    },
  });

  const [output] = Array.isArray(result) ? result : [result];
  if (!('output' in output) || output.output.length !== 1) {
    throw new Error('[vscode-extension] expected the extension to bundle into a single file');
  }

  return output.output[0].code;
}

function hostIframeHtml(): string {
  const html = fs.readFileSync(HOST_IFRAME, 'utf8');
  const relaxed = html.replace(/(connect-src [^;]*?https: wss:)/, '$1 http: ws:');

  if (relaxed === html) {
    throw new Error('[vscode-extension] the extension host iframe no longer has the expected connect-src');
  }

  return relaxed;
}

function readManifest() {
  const {
    main: _main,
    extensionKind: _kind,
    scripts: _scripts,
    contributes,
    ...manifest
  } = JSON.parse(fs.readFileSync(path.join(EXTENSION_DIR, 'package.json'), 'utf8'));

  return {
    ...manifest,
    browser: './extension.js',
    contributes: {
      ...contributes,
      commands: contributes.commands.filter(({ command }: { command: string }) => !REMOVED_COMMANDS.has(command)),
    },
  };
}

export function vscodeExtension(): Plugin {
  let isBuild = false;
  let assets: Promise<ExtensionAssets> | null = null;

  const loadAssets = () => {
    assets ??= bundleExtension().then((code) => ({
      extension: hashedAsset('vscode-calagopus', 'js', 'text/javascript', code),
      icon: hashedAsset('vscode-calagopus', 'png', 'image/png', fs.readFileSync(path.join(EXTENSION_DIR, 'icon.png'))),
      hostIframe: hashedAsset('vscode-extension-host', 'html', 'text/html', hostIframeHtml()),
    }));
    assets.catch(() => (assets = null));

    return assets;
  };

  return {
    name: 'calagopus:vscode-extension',

    config: () => ({
      resolve: {
        alias: [
          { find: /^node:diagnostics_channel$/, replacement: path.join(PACKAGE_DIR, 'src/diagnosticsChannel.ts') },
        ],
      },
    }),

    configResolved(config) {
      isBuild = config.command === 'build';
    },

    configureServer(server) {
      server.watcher.on('change', (file) => {
        if (!file.startsWith(WEB_DIR + path.sep)) return;

        assets = null;
        const module = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (module) server.moduleGraph.invalidateModule(module);
      });

      server.middlewares.use(async (req, res, next) => {
        const pathname = req.url?.split('?')[0];
        if (!pathname?.startsWith('/assets/vscode-')) return next();

        const asset = Object.values(await loadAssets()).find(({ fileName }) => pathname === `/${fileName}`);
        if (!asset) return next();

        res.setHeader('Content-Type', asset.contentType);
        res.end(asset.source);
      });
    },

    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
    },

    async load(id) {
      if (id !== RESOLVED_ID) return;

      const loaded = await loadAssets();
      if (isBuild) {
        for (const { fileName, source } of Object.values(loaded)) {
          this.emitFile({ type: 'asset', fileName, source });
        }
      }

      return [
        `export const manifest = ${JSON.stringify(readManifest())};`,
        `export const extensionUrl = ${JSON.stringify(`/${loaded.extension.fileName}`)};`,
        `export const iconUrl = ${JSON.stringify(`/${loaded.icon.fileName}`)};`,
        `export const hostIframeUrl = ${JSON.stringify(`/${loaded.hostIframe.fileName}`)};`,
      ].join('\n');
    },
  };
}
