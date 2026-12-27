import type { AddressInfo } from 'node:net';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import type { Row } from './util.ts';
import { MOCK_CODE } from './auth.ts';
import { createHandler, createRouter } from './index.ts';
import { createDatabase } from './seed/index.ts';
import { readRoutePermissions } from './sources.ts';
import * as sql from './sql.ts';

const SOURCE = path.resolve(import.meta.dirname, '../../src');
const db = createDatabase('http://localhost');
const router = createRouter();
const handler = createHandler(db, router);
const server = http.createServer((req, res) => void handler(req, res, () => res.writeHead(418).end()));
let port = 0;

before(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  ({ port } = server.address() as AddressInfo);
});
after(() => server.close());

/** `fetch` would clean up the odd paths some of the tests are about. */
function request(method: string, url: string, body?: Row, cookie = '', targetPort = port) {
  return new Promise<{ status: number; cookie: string; body: any }>((resolve, reject) => {
    const headers = { 'content-type': 'application/json', cookie };
    const req = http.request({ port: targetPort, method, path: url, headers }, async (res) => {
      const text = (await res.toArray()).join('');
      const json = res.headers['content-type']?.includes('json');
      const [set = ''] = res.headers['set-cookie'] ?? [];
      resolve({ status: res.statusCode!, cookie: set.split(';')[0], body: json ? JSON.parse(text) : text });
    });
    req.on('error', reject);
    req.end(body && JSON.stringify(body));
  });
}

async function login(user: string) {
  const { status, cookie } = await request('POST', '/api/auth/login', { user, password: 'password' });
  assert.equal(status, 200);
  return (method: string, url: string, body?: Row) => request(method, url, body, cookie);
}

const serverId = (name: string) => db.servers.find((entry) => entry.name === name)!.uuid as string;

test('every request of the frontend has an endpoint', () => {
  const missing: string[] = [];
  let calls = 0;
  for (const file of fs.readdirSync(SOURCE, { recursive: true, encoding: 'utf8' })) {
    if (!/\.tsx?$/.test(file)) continue;
    const content = fs.readFileSync(path.join(SOURCE, file), 'utf8');
    for (const [, method, literal] of content.matchAll(
      /axiosInstance\s*\.(get|post|put|patch|delete)(?:Form)?(?:<[^(]*>)?\(\s*(`[^`]*`|'[^']*')/g,
    )) {
      const url = literal
        .slice(1, -1)
        .replace(/\$\{[^}]*\([^}]*\)\}|\$\{[^}]*\}/g, 'x')
        .split('?')[0];
      // translations are static files of vite, and some urls start with a variable
      if (!url.startsWith('/api/')) continue;
      calls++;
      if (!router.match(method.toUpperCase(), url)) missing.push(`${method.toUpperCase()} ${url} (${file})`);
    }
  }
  assert.ok(calls > 500, `only ${calls} requests were found, the pattern no longer fits the sources`);
  assert.deepEqual(missing, []);
});

test('every endpoint exists in the backend', () => {
  const backend = readRoutePermissions();
  const unknown = router.routes
    .filter(({ pattern }) => /^\/api\/(admin|client)\//.test(pattern))
    .map(({ method, pattern }) => `${method} ${pattern.replace(/:\w+/g, ':')}`)
    .filter((route) => !backend.has(route));
  assert.deepEqual(unknown, []);
});

test('malformed requests are refused, not fatal', async () => {
  assert.equal((await request('GET', '//')).status, 400);
  assert.equal((await request('GET', '//[')).status, 400);
  assert.equal((await request('GET', '/api/client/servers/%zz')).status, 400);
  assert.equal((await request('GET', '/%zz')).status, 400);
  assert.equal((await request('GET', '/api/settings')).status, 200);
});

test('subusers are held to their permissions and files', async () => {
  const alex = await login('alex');
  const base = `/api/client/servers/${serverId('Survival SMP')}`;
  assert.equal((await alex('GET', `${base}/files/list?directory=/`)).status, 200);
  assert.equal((await alex('POST', `${base}/power`, { action: 'kill' })).status, 403);
  assert.equal((await alex('POST', `${base}/settings/rename`, { name: 'x' })).status, 403);
  assert.equal((await alex('GET', `${base}/files/contents?file=/ops.json`)).status, 200);
  assert.equal((await alex('GET', `${base}/files/contents?file=/server.properties`)).status, 404);
  assert.equal((await alex('GET', '/api/admin/users')).status, 403);
});

test('roles only reach what they are granted', async () => {
  const support = await login('support');
  assert.equal((await support('GET', '/api/admin/users')).status, 200);
  assert.equal((await support('GET', '/api/admin/settings')).status, 403);
  assert.equal((await support('POST', '/api/admin/locations', { name: 'x' })).status, 403);
});

test('queries cannot leave their database', async (context) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mock-backend-test-')), 'escaped.db');
  context.after(() => fs.rmSync(path.dirname(file), { recursive: true }));
  const admin = await login('admin');
  const base = `/api/client/servers/${serverId('Survival SMP')}/databases`;
  const { body } = await admin('GET', base);
  const run = (query: string) =>
    admin('POST', `${base}/${body.databases.data[0].uuid}/explorer/query`, { query, rows: 10, read_only: false });
  assert.equal((await run('SELECT 1')).status, 200);
  for (const query of [
    `ATTACH DATABASE '${file}' AS other; CREATE TABLE other.x (a)`,
    `/* c */ -- c\n vacuum INTO '${file}'`,
    `SELECT 1; attach '${file}' AS other`,
  ]) {
    assert.equal((await run(query)).status, 400, query);
  }
  assert.equal(fs.existsSync(file), false);
});

test('only statements that change rows report any', () => {
  const database = sql.openDatabase();
  const affected = (script: string) => sql.query(database, script, 10, false).map((result) => result.rows_affected);
  const script = 'CREATE TABLE x (a); INSERT INTO x VALUES (1), (2); CREATE TABLE y (a); UPDATE x SET a = 3';
  assert.deepEqual(affected(script), [0, 2, 0, 2]);
});

test('an exported database can be imported again', () => {
  const source = sql.openDatabase(`
    CREATE TABLE x (a TEXT, b INTEGER);
    INSERT INTO x VALUES ('semi;colon -- and ''quote''', 1), (NULL, 2);
    CREATE TRIGGER t AFTER INSERT ON x BEGIN UPDATE x SET b = 3; DELETE FROM x WHERE a = 'no'; END;
  `);
  const copy = sql.openDatabase();
  sql.load(copy, `${sql.dump(source)}\nCREATE INDEX i ON x (a); -- done`, true);
  const read = (database: typeof copy) => sql.query(database, 'SELECT * FROM x', 10, true)[0].rows;
  assert.deepEqual(read(copy), read(source));
});

test('registration verifies the email and consumes its token', async () => {
  const suffix = Date.now();
  const email = `registration-${suffix}@example.com`;
  const username = `registration${suffix}`;

  assert.equal((await request('POST', '/api/auth/register/email', { email })).status, 200);
  assert.equal((await request('POST', '/api/auth/register/verify-email', { email, code: '000000' })).status, 400);

  const verified = await request('POST', '/api/auth/register/verify-email', { email, code: MOCK_CODE });
  assert.equal(verified.status, 200);
  assert.equal(verified.body.registration_token.length, 96);

  const payload = {
    username,
    email,
    name_first: null,
    name_last: null,
    password: 'password',
    language: 'en',
    registration_token: verified.body.registration_token,
  };
  const registered = await request('POST', '/api/auth/register', payload);
  assert.equal(registered.status, 200);
  assert.equal(registered.body.user.email_verified, true);
  assert.equal((await request('POST', '/api/auth/register', payload)).status, 400);
});

test('registration code requests do not expose existing accounts', async () => {
  const suffix = Date.now();
  const newEmail = `cooldown-${suffix}@example.com`;
  assert.equal((await request('POST', '/api/auth/register/email', { email: newEmail })).status, 200);
  assert.equal((await request('POST', '/api/auth/register/email', { email: newEmail })).status, 429);

  const existingEmail = 'admin@example.com';
  assert.equal((await request('POST', '/api/auth/register/email', { email: existingEmail })).status, 200);
  assert.equal((await request('POST', '/api/auth/register/email', { email: existingEmail })).status, 429);

  const verified = await request('POST', '/api/auth/register/verify-email', {
    email: existingEmail,
    code: MOCK_CODE,
  });
  assert.equal(verified.status, 200);
  const payload = {
    username: `duplicate${suffix}`,
    email: existingEmail,
    name_first: null,
    name_last: null,
    password: 'password',
    language: 'en',
    registration_token: verified.body.registration_token,
  };
  const duplicate = await request('POST', '/api/auth/register', payload);
  assert.equal(duplicate.status, 400);
  assert.match(duplicate.body.errors[0], /username or email already exists/);

  // A failed duplicate insert must not consume the registration token.
  const retry = await request('POST', '/api/auth/register', payload);
  assert.equal(retry.status, 400);
  assert.match(retry.body.errors[0], /username or email already exists/);
});

test('registration works when email delivery is unavailable', async (context) => {
  const mailMode = db.settings.mail_mode;
  db.settings.mail_mode = { type: 'none' };
  context.after(() => {
    db.settings.mail_mode = mailMode;
  });

  const settings = await request('GET', '/api/settings');
  assert.equal(settings.status, 200);
  assert.equal(settings.body.app.email_verification_available, false);

  const suffix = Date.now();
  const response = await request('POST', '/api/auth/register', {
    username: `noemail${suffix}`,
    email: `noemail-${suffix}@example.com`,
    name_first: null,
    name_last: null,
    password: 'password',
    language: 'en',
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.user.email_verified, true);
});

test('dev-server email OTPs can expire after one second', async (context) => {
  const testDb = createDatabase('http://localhost');
  const testRouter = createRouter({ emailOtpValidityMs: 1000 });
  const testHandler = createHandler(testDb, testRouter);
  const testServer = http.createServer((req, res) => void testHandler(req, res, () => res.writeHead(418).end()));
  await new Promise<void>((resolve) => testServer.listen(0, '127.0.0.1', resolve));
  const testPort = (testServer.address() as AddressInfo).port;
  context.after(() => new Promise<void>((resolve) => testServer.close(() => resolve())));
  const call = (method: string, url: string, body?: Row, cookie = '') => request(method, url, body, cookie, testPort);

  const email = `short-otp-${Date.now()}@example.com`;
  assert.equal((await call('POST', '/api/auth/register/email', { email })).status, 200);

  const admin = testDb.users.find((user) => user.username === 'admin')!;
  admin.email_two_factor_enabled = true;
  const login = await call('POST', '/api/auth/login', { user: 'admin', password: 'password' });
  assert.equal(login.status, 200);
  const confirmationToken = login.body.token;
  assert.equal(
    (await call('POST', '/api/auth/login/checkpoint/email', { confirmation_token: confirmationToken })).status,
    200,
  );

  const alexLogin = await call('POST', '/api/auth/login', { user: 'alex', password: 'password' });
  assert.equal(alexLogin.status, 200);
  assert.equal(
    (await call('POST', '/api/client/account/reauthentication/email', undefined, alexLogin.cookie)).status,
    200,
  );

  await new Promise((resolve) => setTimeout(resolve, 1100));

  assert.equal((await call('POST', '/api/auth/register/verify-email', { email, code: MOCK_CODE })).status, 400);
  assert.equal(
    (
      await call('POST', '/api/auth/login/checkpoint', {
        confirmation_token: confirmationToken,
        code: MOCK_CODE,
        method: 'email',
      })
    ).status,
    400,
  );
  assert.equal(
    (await call('POST', '/api/client/account/reauthentication', { code: MOCK_CODE, method: 'email' }, alexLogin.cookie))
      .status,
    403,
  );

  const freshEmail = `fresh-otp-${Date.now()}@example.com`;
  assert.equal((await call('POST', '/api/auth/register/email', { email: freshEmail })).status, 200);
  assert.equal(
    (await call('POST', '/api/auth/register/verify-email', { email: freshEmail, code: MOCK_CODE })).status,
    200,
  );
  assert.equal(
    (await call('POST', '/api/auth/login/checkpoint/email', { confirmation_token: confirmationToken })).status,
    200,
  );
  assert.equal(
    (
      await call('POST', '/api/auth/login/checkpoint', {
        confirmation_token: confirmationToken,
        code: MOCK_CODE,
        method: 'email',
      })
    ).status,
    200,
  );
  assert.equal(
    (await call('POST', '/api/client/account/reauthentication/email', undefined, alexLogin.cookie)).status,
    200,
  );
  assert.equal(
    (await call('POST', '/api/client/account/reauthentication', { code: MOCK_CODE, method: 'email' }, alexLogin.cookie))
      .status,
    200,
  );
});
