import type { Database } from '../db.ts';
import {
  checkCode,
  isRecent,
  login,
  logout,
  MOCK_CODE,
  reauthenticate,
  requestOptions,
  requireReauthentication,
  resolveCredential,
} from '../auth.ts';
import { type Context, HttpError, Reply, type Router } from '../http.ts';
import { MINUTE, now, type Row, token, uuid } from '../util.ts';

const redirect = (location: string) => new Reply(null, { Location: location }, 302);

/** There is no mail server, whatever would be sent is printed next to the dev server output. */
export function sendMail(to: string, content: string) {
  console.info(`[mock-backend] email to ${to}: ${content}`);
}

const byLogin = (db: Database, name: string) =>
  db.users.find((user) => [user.username, user.email].some((value) => value.toLowerCase() === name?.toLowerCase()));

export interface AuthRouteOptions {
  /** Lifetime of every mock email OTP. The default matches the backend's ten-minute validity. */
  emailOtpValidityMs?: number;
}

export function authRoutes(router: Router, options: AuthRouteOptions = {}) {
  const emailOtpValidityMs = options.emailOtpValidityMs ?? 10 * MINUTE;
  // Login and reauthentication did not previously track code issuance. Only an explicit
  // dev-server lifetime enables those checks; the default router keeps its legacy behavior.
  const emailOtpIsRecent = (created: string | undefined) =>
    created !== undefined && isRecent(created, emailOtpValidityMs / MINUTE);
  const guest = { guest: true };
  // login attempts waiting for their second factor
  const confirmations = new Map<string, { user: string; emailCodeCreated?: string }>();
  const reauthenticationEmailOtps = new Map<string, { user: string; created: string }>();
  const registrationCodes = new Map<string, { created: string; attempts: number }>();
  const registrationTokens = new Map<string, { email: string; created: string }>();

  const confirming = ({ db, body }: Context) => {
    const confirmation = confirmations.get(body.confirmation_token);
    const user = db.users.find((entry) => entry.uuid === confirmation?.user);
    if (!user || !confirmation) throw new HttpError(400, 'invalid or expired confirmation token');
    return { user, confirmation };
  };

  router.post(
    '/api/auth/login',
    (ctx) => {
      const { db, body } = ctx;
      const user = byLogin(db, body.user);
      if (!db.settings.app.password_login_enabled || user?.password_login_disabled) {
        throw new HttpError(403, 'password login is disabled');
      }
      if (!user || user.password === null || user.password !== body.password) {
        throw new HttpError(400, 'invalid username or password');
      }

      const methods = db.twoFactorMethods(user).filter((method) => method !== 'security_key');
      if (methods.length === 0) return login(ctx, user);

      const confirmation = token();
      confirmations.set(confirmation, { user: user.uuid });
      return { type: 'two_factor_required', user: db.renderUser(user), token: confirmation, methods };
    },
    guest,
  );

  router.post(
    '/api/auth/login/checkpoint',
    (ctx) => {
      const { user, confirmation } = confirming(ctx);
      if (
        ctx.body.method === 'email' &&
        options.emailOtpValidityMs !== undefined &&
        !emailOtpIsRecent(confirmation.emailCodeCreated)
      ) {
        throw new HttpError(400, 'invalid or expired confirmation code');
      }
      if (!checkCode(user, ctx.body.code, ctx.body.method)) throw new HttpError(400, 'invalid confirmation code');
      confirmations.delete(ctx.body.confirmation_token);
      return login(ctx, user);
    },
    guest,
  );
  router.post(
    '/api/auth/login/checkpoint/email',
    (ctx) => {
      const { user, confirmation } = confirming(ctx);
      confirmation.emailCodeCreated = now();
      return sendMail(user.email, `your login code is ${MOCK_CODE}`);
    },
    guest,
  );

  for (const path of ['/api/auth/login/security-key', '/api/auth/login/security-key/discoverable']) {
    router.get(
      path,
      (ctx) => {
        const name = ctx.query.get('user');
        return { uuid: uuid(), options: requestOptions(ctx, (name && byLogin(ctx.db, name)) || null) };
      },
      guest,
    );
    router.post(
      path,
      (ctx) => login(ctx, resolveCredential(ctx.db, ctx.body.public_key_credential).user, 'security_key'),
      guest,
    );
  }

  router.post(
    '/api/auth/register/email',
    (ctx) => {
      const { db, body } = ctx;
      if (!db.settings.app.registration_enabled) throw new HttpError(403, 'registration is disabled');
      if (!db.settings.app.password_login_enabled) throw new HttpError(403, 'password login is disabled');
      if (db.settings.mail_mode.type === 'none') {
        throw new HttpError(400, 'registration email verification is not available');
      }
      const email = String(body.email ?? '').toLowerCase();

      // Keep the same cooldown and verification lifecycle for existing and new addresses so the
      // response does not reveal whether an account already owns the address.
      const pending = registrationCodes.get(email);
      if (pending && isRecent(pending.created, 1)) throw new HttpError(429, 'a code was already sent recently');
      for (const [key, value] of registrationTokens) {
        if (value.email === email) registrationTokens.delete(key);
      }
      registrationCodes.set(email, { created: now(), attempts: 0 });
      sendMail(email, `your registration code is ${MOCK_CODE}`);
    },
    guest,
  );

  router.post(
    '/api/auth/register/verify-email',
    (ctx) => {
      const email = String(ctx.body.email ?? '').toLowerCase();
      const pending = registrationCodes.get(email);
      if (!pending || !emailOtpIsRecent(pending.created)) throw new HttpError(400, 'invalid or expired code');
      if (ctx.body.code !== MOCK_CODE) {
        pending.attempts += 1;
        if (pending.attempts >= 5) registrationCodes.delete(email);
        throw new HttpError(400, 'invalid or expired code');
      }

      const registrationToken = token(72);
      registrationTokens.set(registrationToken, { email, created: now() });
      registrationCodes.delete(email);
      return { registration_token: registrationToken };
    },
    guest,
  );

  router.post(
    '/api/auth/register',
    (ctx) => {
      const { db, body } = ctx;
      if (!db.settings.app.registration_enabled) throw new HttpError(403, 'registration is disabled');
      if (!db.settings.app.password_login_enabled) throw new HttpError(403, 'password login is disabled');
      const { captcha: _, registration_token: registrationToken, ...data } = body;
      let emailVerified = !db.settings.app.email_verification_required;
      const emailVerificationAvailable = db.settings.mail_mode.type !== 'none';
      const initialRegistration = db.users.length === 0;

      if (emailVerificationAvailable && !initialRegistration && !registrationToken) {
        throw new HttpError(400, 'email verification is required');
      }

      let pendingRegistration: { email: string; created: string } | undefined;
      if (registrationToken) {
        const pending = registrationTokens.get(registrationToken);
        if (!pending || pending.email !== String(data.email).toLowerCase() || !isRecent(pending.created, 15)) {
          throw new HttpError(400, 'invalid or expired registration token');
        }
        pendingRegistration = pending;
        emailVerified = true;
      }

      // Match the production unique-violation response without consuming a valid token when the
      // insert fails. A retry with another username therefore has the same duplicate-email result.
      if (
        db.users.some(
          (user) =>
            user.username.toLowerCase() === String(data.username).toLowerCase() ||
            user.email.toLowerCase() === String(data.email).toLowerCase(),
        )
      ) {
        throw new HttpError(400, 'user with username or email already exists');
      }

      const user = db.createUser({ ...data, email_verified: emailVerified });
      if (registrationToken && pendingRegistration) {
        registrationTokens.delete(registrationToken);
        registrationCodes.delete(pendingRegistration.email);
      }
      if (!user.email_verified) sendVerification(ctx, user);
      return login(ctx, user);
    },
    guest,
  );

  router.post(
    '/api/auth/password/forgot',
    ({ db, body, origin }) => {
      const user = db.users.find((entry) => entry.email.toLowerCase() === body.email?.toLowerCase());
      // whether the address exists is not given away
      if (user) sendPasswordReset(origin, user);
    },
    guest,
  );
  router.post(
    '/api/auth/password/reset',
    ({ db, body }) => {
      const user = db.users.find((entry) => entry.uuid === resets.get(body.token));
      if (!user) throw new HttpError(400, 'invalid or expired token');
      resets.delete(body.token);
      user.password = body.new_password;
    },
    guest,
  );

  router.post(
    '/api/auth/email/verify',
    ({ db, body }) => {
      const verification = verifications.get(body.token);
      const user = db.users.find((entry) => entry.uuid === verification?.user);
      if (!user || !verification || !isRecent(verification.created, 60 * 24)) {
        throw new HttpError(400, 'invalid or expired token');
      }
      verifications.delete(body.token);
      Object.assign(user, { email: verification.email, email_verified: true });
      return { user_uuid: user.uuid, email: user.email };
    },
    guest,
  );

  // oauth, where the mock is the panel and the provider at once and approves everything

  router.get(
    '/api/auth/oauth',
    ({ db }) => ({
      oauth_providers: db.oauthProviders
        .filter((provider) => provider.enabled && provider.login_viewable)
        .map(db.renderOAuthProvider),
    }),
    guest,
  );
  router.get(
    '/api/auth/oauth/redirect/:provider',
    (ctx) => {
      const { db, params, session } = ctx;
      const provider = db.find(db.oauthProviders, params.provider, 'oauth provider');
      const link = db.oauthLinks.find((entry) => entry.oauth_provider_uuid === provider.uuid);

      if (session) {
        if (!db.oauthLinks.some((e) => e.oauth_provider_uuid === provider.uuid && e.user_uuid === session.user.uuid)) {
          db.oauthLinks.unshift({
            uuid: uuid(),
            user_uuid: session.user.uuid,
            oauth_provider_uuid: provider.uuid,
            identifier: `mock-${session.user.username}`,
            last_used: null,
            created: now(),
          });
        }
        return redirect('/account/oauth-links');
      }

      const user = db.users.find((entry) => entry.uuid === link?.user_uuid);
      if (!user) return redirect(`/auth/login?error=${encodeURIComponent('no account is linked to this provider')}`);
      link!.last_used = now();
      login(ctx, user, 'oauth');
      return redirect('/');
    },
    guest,
  );

  router.get('/api/client/account/reauthentication/oauth/:provider', (ctx) => {
    ctx.db.find(ctx.db.oauthProviders, ctx.params.provider, 'oauth provider');
    reauthenticate(ctx, 'full');
    const target = ctx.query.get('redirect') ?? '/';
    return redirect(/^\/(?![/\\])/.test(target) ? target : '/');
  });
  router.get('/api/client/account/reauthentication', ({ db, session, user }) => {
    const current = session?.reauthentication;
    const active = current && current.expires > Date.now() ? current : null;
    const methods = db.twoFactorMethods(user);
    return {
      level: active?.level ?? null,
      expires: active ? new Date(active.expires).toISOString() : null,
      methods: {
        password: user.password !== null,
        two_factor: methods.filter((method) => method !== 'security_key'),
        security_key: methods.includes('security_key'),
        oauth_providers: db.oauthLinks
          .filter((link) => link.user_uuid === user.uuid)
          .map((link) => db.renderOAuthProvider(db.find(db.oauthProviders, link.oauth_provider_uuid, 'provider'))),
      },
    };
  });
  router.post('/api/client/account/reauthentication', (ctx) => {
    const { db, body, user } = ctx;
    const emailOtpKey = ctx.session?.uuid ?? user.uuid;
    const codeRequired = db.twoFactorMethods(user).some((method) => method !== 'security_key');
    let level: 'any' | 'full' | null = null;

    if (body.public_key_credential) {
      if (resolveCredential(db, body.public_key_credential).user !== user) {
        throw new HttpError(403, 'failed to verify security key');
      }
      level = 'full';
    }
    if (body.password != null) {
      if (body.password !== user.password) throw new HttpError(422, 'invalid password');
      level = codeRequired ? 'any' : 'full';
    }
    if (body.code != null) {
      if (body.method === 'email' && options.emailOtpValidityMs !== undefined) {
        const pending = reauthenticationEmailOtps.get(emailOtpKey);
        if (!pending || pending.user !== user.uuid || !emailOtpIsRecent(pending.created)) {
          throw new HttpError(403, 'invalid or expired confirmation code');
        }
      }
      if (!checkCode(user, body.code, body.method)) throw new HttpError(403, 'invalid confirmation code');
      level = user.password === null || body.password != null ? 'full' : (level ?? 'any');
    }
    if (!level) throw new HttpError(400, 'no reauthentication method provided');

    reauthenticationEmailOtps.delete(emailOtpKey);
    reauthenticate(ctx, level);
    return { level };
  });
  router.delete('/api/client/account/reauthentication', ({ session }) => {
    if (session) session.reauthentication = null;
  });
  router.post('/api/client/account/reauthentication/email', (ctx) => {
    const key = ctx.session?.uuid ?? ctx.user.uuid;
    reauthenticationEmailOtps.set(key, { user: ctx.user.uuid, created: now() });
    return sendMail(ctx.user.email, `your confirmation code is ${MOCK_CODE}`);
  });
  router.get('/api/client/account/reauthentication/security-key', (ctx) => ({
    options: requestOptions(ctx, ctx.user),
  }));
  router.post('/api/client/account/logout', logout);

  router.put('/api/client/account/email', (ctx) => {
    requireReauthentication(ctx, 'full');
    const { db, body, user } = ctx;
    if (db.users.some((entry) => entry !== user && entry.email.toLowerCase() === body.email.toLowerCase())) {
      throw new HttpError(409, 'email is already in use');
    }
    if (!db.settings.app.email_verification_required) {
      user.email = body.email;
      return { pending: false };
    }
    sendVerification(ctx, user, body.email);
    return { pending: true };
  });
  router.post('/api/client/account/email/resend-verification', (ctx) => {
    if (ctx.user.email_verified) throw new HttpError(409, 'email is already verified');
    sendVerification(ctx, ctx.user);
    return { email: ctx.user.email };
  });
}

const resets = new Map<string, string>();

export function sendPasswordReset(origin: string, user: Row) {
  const reset = token();
  resets.set(reset, user.uuid);
  sendMail(user.email, `reset your password at ${origin}/auth/reset-password?token=${reset}`);
}

const verifications = new Map<string, { user: string; email: string; created: string }>();

function sendVerification({ origin }: Context, user: Row, email = user.email) {
  const id = token();
  verifications.set(id, { user: user.uuid, email, created: now() });
  sendMail(email, `verify your address at ${origin}/auth/verify-email?token=${id}`);
}
