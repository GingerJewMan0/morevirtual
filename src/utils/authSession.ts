export type Account = Readonly<{ id: string; email: string; tier: 'free' | 'premium' }>;
export type AccountStatus = 'checking' | 'disabled' | 'enabled' | 'unavailable';
export type AccountSnapshot = Readonly<{ status: AccountStatus; user: Account | null; scope: number }>;
export type AuthResponse = { user: Account; token: string; expiresAt: string };

function isAccount(value: unknown): value is Account {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<Account>;
  return typeof v.id === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v.id) &&
    typeof v.email === 'string' && v.email.length <= 254 && (v.tier === 'free' || v.tier === 'premium');
}
export function parseAuthResponse(value: unknown, now = Date.now()): AuthResponse | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Partial<AuthResponse>;
  if (!isAccount(v.user) || typeof v.token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(v.token) ||
    typeof v.expiresAt !== 'string') return null;
  const expires = Date.parse(v.expiresAt);
  if (!Number.isFinite(expires) || expires <= now || expires - now > 13 * 3600_000) return null;
  return { user: Object.freeze({ id: v.user.id, email: v.user.email, tier: v.user.tier }), token: v.token, expiresAt: v.expiresAt };
}

// Runtime memory only, never localStorage, cookies or URLs.
export function createSessionMemory() {
  let snapshot: AccountSnapshot = Object.freeze({ status: 'checking', user: null, scope: 0 });
  let session: AuthResponse | null = null;
  let expiry: ReturnType<typeof setTimeout> | undefined;
  const listeners = new Set<() => void>();
  const notify = (next: AccountSnapshot) => {
    snapshot = Object.freeze(next);
    for (const fn of listeners) fn();
  };
  const clear = () => {
    if (expiry !== undefined) clearTimeout(expiry);
    expiry = undefined;
    session = null;
    notify({ ...snapshot, user: null, scope: snapshot.scope + 1 });
  };
  return {
    get: () => snapshot,
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    setStatus(status: AccountStatus) {
      if (status === snapshot.status) return;
      if (status !== 'enabled' && session) clear();
      notify({ ...snapshot, status });
    },
    install(response: unknown) {
      const valid = parseAuthResponse(response);
      if (!valid || snapshot.status !== 'enabled') throw new Error('AUTH_INVALID_RESPONSE');
      if (expiry !== undefined) clearTimeout(expiry);
      session = valid;
      expiry = setTimeout(clear, Math.max(1, Date.parse(valid.expiresAt) - Date.now()));
      notify({ ...snapshot, user: valid.user, scope: snapshot.scope + 1 });
    },
    token(scope: number) {
      if (scope !== snapshot.scope) throw new Error('AUTH_SESSION_CHANGED');
      if (session && Date.parse(session.expiresAt) <= Date.now()) { clear(); throw new Error('AUTH_REQUIRED'); }
      return session?.token ?? null;
    },
    clear(scope: number) { if (scope === snapshot.scope) clear(); }
  };
}
