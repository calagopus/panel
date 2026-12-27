import { fileURLToPath } from 'node:url';
import type { Database } from '../db.ts';
import { loadIconPackage } from '../../fontawesome-icons.ts';
import { Reply, type Router } from '../http.ts';
import { readLanguages } from '../sources.ts';
import { now, pick, type Row } from '../util.ts';

const ICON_SETS: Record<string, string> = {
  solid: '@fortawesome/free-solid-svg-icons',
  regular: '@fortawesome/free-regular-svg-icons',
  brands: '@fortawesome/free-brands-svg-icons',
};

/** The icon with the given `fontawesome:<set>:<name>` identifier, by its name or one of its aliases. */
async function findIcon(identifier: string): Promise<Row | null> {
  const [source, set, name] = identifier.split(':');
  if (source !== 'fontawesome' || !(set in ICON_SETS)) return null;

  const { icons } = await loadIconPackage(fileURLToPath(import.meta.resolve(ICON_SETS[set])));
  for (const { iconName, icon } of icons.values()) {
    if (!Array.isArray(icon) || (iconName !== name && !icon[2].includes(name))) continue;
    return { width: icon[0], height: icon[1], path: Array.isArray(icon[4]) ? icon[4].join(' ') : icon[4] };
  }
  return null;
}

/** Collects every `icon` below a value, wherever configured routes keep them. */
function collectIcons(value: unknown, found: Set<string>) {
  if (value === null || typeof value !== 'object') return;
  for (const [key, entry] of Object.entries(value)) {
    if (key === 'icon' && typeof entry === 'string') found.add(entry);
    else collectIcons(entry, found);
  }
}

export function publicSettings(db: Database): Row {
  const { api_docs, app, captcha_provider: captcha, server, user, webauthn, oobe_step } = db.settings;
  return {
    time: now(),
    oobe_step,
    disabled_extensions: db.disabledExtensions,
    captcha_provider: pick(captcha, ['type', 'site_key', 'api_url', 'v3']),
    app: {
      email_verification_available: db.settings.mail_mode.type !== 'none',
      ...pick(app, [
        'url',
        'additional_urls',
        'icon',
        'icon_light',
        'banner',
        'banner_light',
        'name',
        'language',
        'registration_enabled',
        'password_login_enabled',
        'email_two_factor_enabled',
        'email_verification_required',
        'two_factor_accepted_methods',
      ]),
      debug: db.debug,
    },
    webauthn: pick(webauthn, ['enabled', 'allow_discoverable']),
    server,
    user,
    api_docs: pick(api_docs, ['access']),
  };
}

const isActive = (announcement: Row) =>
  announcement.enabled &&
  (!announcement.enabled_start || announcement.enabled_start <= now()) &&
  (!announcement.enabled_end || announcement.enabled_end > now());

const SCOPES = ['locations', 'nodes', 'backup_configurations', 'eggs'];

/** Active announcements for the whole panel, or the ones that target the given server. */
export function announcements(db: Database, server: Row | null): Row[] {
  const node = server && db.find(db.nodes, server.node_uuid, 'node');
  const ids = server && node && [node.location_uuid, node.uuid, server.backup_configuration_uuid, server.egg_uuid];
  return db.announcements
    .filter(isActive)
    .filter((announcement) =>
      ids
        ? SCOPES.some((scope, index) => announcement[scope].includes(ids[index]))
        : SCOPES.every((scope) => announcement[scope].length === 0),
    )
    .map((announcement) =>
      pick(announcement, [
        'uuid',
        'type',
        'dismissible',
        'dismissible_end',
        'title',
        'title_translations',
        'content',
        'content_translations',
      ]),
    );
}

export function publicRoutes(router: Router) {
  const guest = { guest: true };

  router.get('/api/settings', ({ db }) => publicSettings(db), guest);
  router.get('/api/languages', () => ({ languages: readLanguages() }), guest);
  router.get(
    '/api/timezones',
    () => ({ timezones: Array.from(new Set(['UTC', ...Intl.supportedValuesOf('timeZone')])) }),
    guest,
  );
  router.get('/api/announcements', ({ db }) => ({ announcements: announcements(db, null) }), guest);

  router.get(
    '/api/icons',
    async ({ db }) => {
      const identifiers = new Set<string>();
      collectIcons([db.settings.user.route_order, db.eggConfigurations, db.oauthProviders], identifiers);
      const icons = await Promise.all(Array.from(identifiers, async (id) => [id, await findIcon(id)] as const));
      return { icons: Object.fromEntries(icons.filter(([, icon]) => icon !== null)) };
    },
    guest,
  );

  router.get(
    '/avatars/:file',
    ({ db, params }) => {
      const avatar = db.avatars.get(params.file);
      return avatar ? new Reply(avatar.body, { 'Content-Type': avatar.type }) : new Reply(null, {}, 404);
    },
    guest,
  );

  router.get(
    '/site.webmanifest',
    ({ db }) => {
      const { app, metadata } = db.settings;
      return new Reply(
        JSON.stringify({
          name: metadata.pwa_name ?? app.name,
          short_name: metadata.pwa_short_name ?? app.name,
          start_url: '/',
          display: metadata.pwa_display.replace('_', '-'),
          theme_color: metadata.theme_color,
          background_color: metadata.pwa_background_color,
          icons:
            metadata.pwa_icons.length > 0
              ? metadata.pwa_icons
              : [192, 512].map((size) => ({
                  src: `/android-chrome-${size}x${size}.png`,
                  sizes: `${size}x${size}`,
                  type: 'image/png',
                })),
        }),
        { 'Content-Type': 'application/manifest+json' },
      );
    },
    guest,
  );

  router.get('/openapi.json', () => ({
    openapi: '3.1.0',
    info: { title: 'Calagopus Panel (mock backend)', version: 'mock' },
    paths: Object.fromEntries(
      Array.from(new Set(router.routes.map(({ pattern }) => pattern)), (pattern) => [
        pattern.replace(/:(\w+)/g, '{$1}'),
        Object.fromEntries(
          router.routes
            .filter((route) => route.pattern === pattern)
            .map(({ method }) => [method.toLowerCase(), { responses: { 200: { description: 'OK' } } }]),
        ),
      ]),
    ),
  }));

  router.get(
    '/api',
    () =>
      new Reply(
        '<!doctype html><title>API documentation</title><body style="font-family: sans-serif; margin: 3rem">' +
          '<h1>API documentation</h1><p>The mock backend has no API explorer. ' +
          'The routes it answers are listed in <a href="/openapi.json">openapi.json</a>.</p></body>',
        { 'Content-Type': 'text/html; charset=utf-8' },
      ),
    guest,
  );
}
