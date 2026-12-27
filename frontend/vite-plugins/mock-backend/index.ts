import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import type { Database } from './db.ts';
import type { Row } from './util.ts';
import { MOCK_CODE, MOCK_PASSWORD, resolveSession, type Session } from './auth.ts';
import { downloadRoutes } from './downloads.ts';
import { frameLoginScript, restoreFrameCookies } from './frame-login.ts';
import { type Context, HttpError, parseBody, readBody, requestUrl, Router, send, sendError } from './http.ts';
import { assertAllowed } from './permissions.ts';
import { accountRoutes, teamRoutes } from './routes/account.ts';
import { adminDatabaseRoutes } from './routes/admin-databases.ts';
import { eggRoutes } from './routes/admin-eggs.ts';
import { infrastructureRoutes } from './routes/admin-infrastructure.ts';
import { panelRoutes } from './routes/admin-panel.ts';
import { adminServerRoutes } from './routes/admin-servers.ts';
import { adminUserRoutes } from './routes/admin-users.ts';
import { authRoutes, type AuthRouteOptions } from './routes/auth.ts';
import { databaseRoutes } from './routes/databases.ts';
import { fileRoutes } from './routes/files.ts';
import { publicRoutes } from './routes/public.ts';
import { serverRoutes } from './routes/server.ts';
import { startClock } from './runtime.ts';
import { createDatabase } from './seed/index.ts';
import { createSockets } from './sockets.ts';

const PATHS = /^\/(?:api|wings-proxy|avatars|assets)(?:\/|$)|^\/(?:openapi\.json|site\.webmanifest)$/;

export function createRouter(options: AuthRouteOptions = {}): Router {
  const router = new Router();
  for (const register of [
    publicRoutes,
    (router: Router) => authRoutes(router, options),
    accountRoutes,
    teamRoutes,
    serverRoutes,
    databaseRoutes,
    fileRoutes,
    downloadRoutes,
    infrastructureRoutes,
    eggRoutes,
    adminServerRoutes,
    adminDatabaseRoutes,
    adminUserRoutes,
    panelRoutes,
  ]) {
    register(router);
  }
  return router;
}

/** The url the browser uses, which differs from the socket's when a tunnel or preview proxy is in front. */
function originOf(req: IncomingMessage): string {
  const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? 'localhost')
    .split(',')[0]
    .trim();
  // some proxies replace the host with the one they connect to, the browser still tells that it is its own page
  const own = req.headers['sec-fetch-site'] === 'same-origin';
  for (const source of [req.headers.origin, req.headers.referer]) {
    if (source && URL.canParse(source) && (own || new URL(source).host === host)) return new URL(source).origin;
  }
  const forwarded = String(req.headers['x-forwarded-proto'] ?? '')
    .split(',')[0]
    .trim();
  const secure = 'encrypted' in req.socket;
  return `${forwarded.replace(/^ws/, 'http') || (secure ? 'https' : 'http')}://${host}`;
}

/** The session behind a request, and the user it acts as. */
function authenticate(db: Database, req: IncomingMessage): { user: Row; session: Session } | null {
  const session = resolveSession(db, req.headers);
  if (!session) return null;
  const impersonated = req.headers['calagopus-user'] as string | undefined;
  const user =
    impersonated && session.user.admin ? db.users.find((entry) => entry.uuid === impersonated) : session.user;
  if (!user) throw new HttpError(403, 'user not found');
  return { user, session };
}

export function createHandler(db: Database, router: Router) {
  return async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = requestUrl(req);
    // the static file middleware behind this one ends the dev server over these
    if (!url) return sendError(req, res, new HttpError(400, 'invalid url'));
    if (!PATHS.test(url.pathname)) return next();
    const storeCookie = restoreFrameCookies(req);

    try {
      const origin = originOf(req);
      if (origin !== db.origin) {
        // the configured url follows the address in use until someone changes it
        if (db.settings.app.url === db.origin) db.settings.app.url = origin;
        db.origin = origin;
      }

      const method = req.method ?? 'GET';
      const raw = await readBody(req);
      const match = router.match(method, url.pathname);
      if (!match) throw new HttpError(404, 'route not found');

      const auth = match.route.guest ? null : authenticate(db, req);
      if (!match.route.guest && !auth) throw new HttpError(401, 'unauthorized');

      // servers are also addressed by the first part of their uuid
      const short = match.route.pattern.startsWith('/api/admin/servers/:id')
        ? db.servers.find((server) => server.uuid_short === match.params.id)
        : undefined;
      if (short) match.params.id = short.uuid;

      const context: Context = {
        db,
        method,
        path: url.pathname,
        params: match.params,
        query: url.searchParams,
        headers: req.headers,
        raw,
        body: parseBody(raw, req.headers['content-type']),
        origin,
        session: auth?.session ?? resolveSession(db, req.headers),
        user: auth?.user as Row,
        setCookie: storeCookie ?? ((value) => res.appendHeader('Set-Cookie', value)),
      };
      if (auth) assertAllowed(context, match.route);
      send(req, res, await match.route.handler(context));
    } catch (error) {
      sendError(req, res, error);
    }
  };
}

const escape = (value: unknown) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;');

/** Fills in what the backend's templates would, `{{ settings.app.name }}` and the like. */
function renderIndex(html: string, { settings, origin }: Database): string {
  const { app, metadata } = settings;
  const values: Row = {
    settings,
    metadata: {
      ...metadata,
      apple_touch_icon: '/apple-touch-icon.png',
      apple_title: metadata.pwa_short_name ?? app.name,
      robots: metadata.indexable ? 'index, follow' : 'noindex, nofollow',
      og_image: metadata.og_image ?? `${origin}/android-chrome-512x512.png`,
    },
  };
  return html.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, path: string) =>
    escape(path.split('.').reduce<any>((parent, key) => parent?.[key], values)),
  );
}

/**
 * Answers everything the backend would from memory, so that the frontend runs on its own. Only ever used by
 * the dev server in `mock` mode, see `pnpm dev:mock`.
 */
export function mockBackend(): Plugin {
  let db: Database;
  return {
    name: 'calagopus:mock-backend',
    apply: 'serve',

    config(config) {
      // it would forward the same paths to a backend that is not there
      if (config.server) config.server.proxy = undefined;
      // lets `pnpm dev` run next to it, the two would discard each other's prebundled dependencies
      return { cacheDir: 'node_modules/.vite-mock' };
    },

    configureServer(server) {
      db = createDatabase('http://localhost:5173');
      // Keep the short lifetime specific to the mock Vite dev server. Other callers, including
      // the mock test harness, retain the backend's normal ten-minute email OTP validity.
      const router = createRouter({ emailOtpValidityMs: 1000 });
      const stopClock = startClock(db);
      const upgrade = createSockets(db, router, (req) => {
        restoreFrameCookies(req);
        return authenticate(db, req);
      });

      const onUpgrade = (...args: Parameters<typeof upgrade>) => {
        try {
          upgrade(...args);
        } catch (error) {
          args[1].destroy();
          console.error('[mock-backend] websocket upgrade failed', error);
        }
      };
      server.httpServer?.on('upgrade', onUpgrade);
      server.httpServer?.once('close', stopClock);

      const handler = createHandler(db, router);
      server.middlewares.use((req, res, next) => void handler(req, res, next));

      const { printUrls } = server;
      server.printUrls = () => {
        printUrls();
        server.config.logger.info(
          `\n  Mock backend: log in as admin, alex or support with the password "${MOCK_PASSWORD}", every code is ${MOCK_CODE}\n`,
        );
      };
    },

    transformIndexHtml: {
      order: 'pre',
      handler: (html) => ({
        html: renderIndex(html, db),
        tags: [{ tag: 'script', children: frameLoginScript(), injectTo: 'head-prepend' }],
      }),
    },
  };
}
