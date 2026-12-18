import { useEffect, useSyncExternalStore } from 'react';
import { getApiUrl, type ApiEndpoint } from './apiUrl';
import { createSessionMemory } from './authSession';
export type { AccountSnapshot } from './authSession';

const memory = createSessionMemory();
let checking: Promise<void> | undefined;
export function refreshAuthStatus(): Promise<void> {
  if (checking) return checking;
  checking = (async () => {
    try {
      const r = await fetch(getApiUrl('/api/auth/status'), {
        cache: 'no-store', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(8000)
      });
      if (!r.ok) throw new Error('AUTH_UNAVAILABLE');
      const body = await r.json();
      if (typeof body.enabled !== 'boolean') throw new Error('AUTH_UNAVAILABLE');
      memory.setStatus(body.enabled ? 'enabled' : 'disabled');
    } catch { memory.setStatus('unavailable'); }
  })().finally(() => { checking = undefined; });
  return checking;
}
export function useAuth() {
  return useSyncExternalStore(memory.subscribe, memory.get, memory.get);
}
export function useAuthBootstrap() {
  useEffect(() => { void refreshAuthStatus(); }, []);
  return useAuth();
}
export async function authenticatedFetch(endpoint: ApiEndpoint, init: RequestInit, scope: number) {
  const snapshot = memory.get();
  const token = memory.token(scope);
  if (snapshot.status === 'enabled' && !token) throw new Error('AUTH_REQUIRED');
  if (snapshot.status !== 'enabled' && snapshot.status !== 'disabled') throw new Error('AUTH_UNAVAILABLE');
  const headers = new Headers(init.headers);
  headers.delete('Authorization');
  if (token) headers.set('Authorization', 'Bearer ' + token);
  const r = await fetch(getApiUrl(endpoint), { ...init, headers, credentials: 'omit', cache: 'no-store', redirect: 'error' });
  if (r.status === 401 && token) memory.clear(scope);
  return r;
}
export async function signIn(kind: 'login' | 'register', email: string, password: string, scope: number) {
  if (memory.get().status !== 'enabled' || memory.get().scope !== scope || memory.get().user) throw new Error('AUTH_UNAVAILABLE');
  // Deliberately separate from authenticatedFetch: these routes establish sessions.
  const r = await fetch(getApiUrl(kind === 'login' ? '/api/auth/login' : '/api/auth/register'), {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
    credentials: 'omit', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000)
  });
  const body = await r.json().catch(() => null);
  if (!r.ok) throw new Error(r.status === 429 ? 'TRY_LATER' : r.status === 409 ? 'ACCOUNT_UNAVAILABLE' :
    r.status === 400 ? 'INVALID_CREDENTIALS_FORMAT' : r.status === 401 ? 'INVALID_CREDENTIALS' : 'AUTH_UNAVAILABLE');
  if (memory.get().scope !== scope) throw new Error('AUTH_SESSION_CHANGED');
  memory.install(body);
}
export async function signOut(scope: number) {
  // Keep the session visible if revocation could not be confirmed; the user can retry.
  const token = memory.token(scope);
  if (!token) { memory.clear(scope); return; }
  const r = await fetch(getApiUrl('/api/auth/logout'), {
    method: 'POST', headers: { Authorization: 'Bearer ' + token },
    credentials: 'omit', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000)
  });
  if (r.status !== 204 && r.status !== 401) throw new Error('AUTH_UNAVAILABLE');
  memory.clear(scope);
}
