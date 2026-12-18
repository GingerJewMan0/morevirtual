import express, { type Request, type Response, type NextFunction } from 'express';
import { AttemptLimiter, bearer, hashPassword, HashBusy, normalizeEmail, validPassword, verifyPassword } from './security.ts';
import type { AuthStore } from './store.ts';

function noCache(_req: Request, res: Response, next: NextFunction) {
  res.set('Cache-Control', 'no-store');
  next();
}
function fail(res: Response, status: number, code: string) { return res.status(status).json({ code, error: code }); }
export function accountRouter(store: AuthStore | null) {
  const router = express.Router();
  router.use(noCache);
  router.get('/status', (_req, res) => res.json({ enabled: !!store }));
  if (!store) {
    router.use((_req, res) => fail(res, 503, 'AUTH_DISABLED'));
    return router;
  }
  const ip = new AttemptLimiter(20, 15 * 60_000);
  const identity = new AttemptLimiter(8, 15 * 60_000);
  const register = new AttemptLimiter(5, 15 * 60_000);
  // Bound the request rate before parsing or hashing unauthenticated data.
  router.use(['/login', '/register'], (req, res, next) => {
    if (!ip.allow(req.ip ?? 'unknown')) { fail(res, 429, 'TRY_LATER'); return; }
    next();
  });
  router.use(express.json({ limit: '8kb', strict: true }));
  router.post(['/register', '/login'], async (req, res) => {
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    if (!email || !validPassword(password)) { fail(res, 400, 'INVALID_CREDENTIALS_FORMAT'); return; }
    if (Object.keys(req.body).some(k => k !== 'email' && k !== 'password')) {
      fail(res, 400, 'INVALID_CREDENTIALS_FORMAT'); return;
    }
    if (!identity.allow(email)) { fail(res, 429, 'TRY_LATER'); return; }
    try {
      if (req.path === '/register') {
        if (!register.allow(req.ip ?? 'unknown')) { fail(res, 429, 'TRY_LATER'); return; }
        const result = await store.register(email, await hashPassword(password));
        if (!result) { fail(res, 409, 'ACCOUNT_UNAVAILABLE'); return; }
        res.status(201).json(result);
      } else {
        const user = await store.findCredentials(email);
        if (!(await verifyPassword(password, user?.password_hash ?? null)) || !user) {
          fail(res, 401, 'INVALID_CREDENTIALS'); return;
        }
        res.json(await store.startSession(user));
      }
    } catch (e) {
      if (e instanceof HashBusy) { fail(res, 429, 'TRY_LATER'); return; }
      console.error('[auth] Account operation failed');
      fail(res, 503, 'AUTH_UNAVAILABLE');
    }
  });
  router.get('/me', async (req, res) => {
    const token = bearer(req.headers.authorization);
    if (!token) { fail(res, 401, 'AUTH_REQUIRED'); return; }
    try {
      const user = await store.authenticate(token);
      if (!user) { fail(res, 401, 'AUTH_REQUIRED'); return; }
      res.json({ user });
    } catch { fail(res, 503, 'AUTH_UNAVAILABLE'); }
  });
  router.post('/logout', async (req, res) => {
    const token = bearer(req.headers.authorization);
    if (!token) { fail(res, 401, 'AUTH_REQUIRED'); return; }
    try { await store.revoke(token); res.status(204).end(); }
    catch { fail(res, 503, 'AUTH_UNAVAILABLE'); }
  });
  router.use((_req, res) => fail(res, 404, 'NOT_FOUND'));
  router.use((err: { status?: number }, _req: Request, res: Response, _next: NextFunction) =>
    fail(res, err.status === 413 ? 413 : 400, 'INVALID_REQUEST'));
  return router;
}

export function requireAccount(store: AuthStore): express.RequestHandler {
  return async (req, res, next) => {
    const token = bearer(req.headers.authorization);
    if (!token) { fail(res, 401, 'AUTH_REQUIRED'); return; }
    try {
      const user = await store.authenticate(token);
      if (!user) { fail(res, 401, 'AUTH_REQUIRED'); return; }
      res.locals.account = user;
      next();
    } catch { fail(res, 503, 'AUTH_UNAVAILABLE'); }
  };
}
