import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { accountLabels } from '../utils/accountLabels';
import { refreshAuthStatus, signIn, signOut, useAuth } from '../utils/authClient';

export function AccountPanel() {
  const { i18n } = useTranslation();
  const l = accountLabels(i18n.language || 'es');
  const auth = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const field = 'w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm';
  const button = 'rounded-xl bg-amber-600 px-4 py-2.5 text-white font-semibold text-sm disabled:opacity-50';
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try { await signIn(mode, email, password, auth.scope); }
    catch (err) {
      const code = err instanceof Error ? err.message : '';
      setError(code === 'INVALID_CREDENTIALS' ? l.invalid : code === 'INVALID_CREDENTIALS_FORMAT' ? l.format :
        code === 'ACCOUNT_UNAVAILABLE' ? l.exists : code === 'TRY_LATER' ? l.throttled : l.unavailable);
    } finally { setPassword(''); setBusy(false); }
  }
  async function logout() {
    if (busy) return;
    setBusy(true); setError('');
    try { await signOut(auth.scope); } catch { setError(l.unavailable); }
    finally { setBusy(false); }
  }
  return (
    <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-slate-800 dark:text-slate-100 space-y-4">
      <h2 className="font-serif text-xl font-bold">{l.title}</h2>
      {auth.status !== 'enabled' ? (
        <div className="space-y-3">
          <p className="text-sm">{auth.status === 'checking' ? l.checking : auth.status === 'disabled' ? l.disabled : l.unavailable}</p>
          {auth.status !== 'checking' && <button className={button} onClick={() => void refreshAuthStatus()}>{l.retry}</button>}
        </div>
      ) : auth.user ? (
        <div className="space-y-3">
          <p className="text-sm break-all" dir="ltr">{auth.user.email}</p>
          <p className="text-sm font-medium">{auth.user.tier === 'premium' ? l.premium : l.free}</p>
          <button className={button} disabled={busy} onClick={() => void logout()}>{busy ? l.working : l.logout}</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <div className="flex gap-2">
            <button type="button" className={mode === 'login' ? button : field} disabled={busy} onClick={() => { setMode('login'); setError(''); }}>{l.login}</button>
            <button type="button" className={mode === 'register' ? button : field} disabled={busy} onClick={() => { setMode('register'); setError(''); }}>{l.register}</button>
          </div>
          <label className="block text-sm font-medium">{l.email}
            <input dir="ltr" type="email" autoComplete="username" className={field} required maxLength={254} disabled={busy} value={email} onChange={e => setEmail(e.target.value)} />
          </label>
          <label className="block text-sm font-medium">{l.password}
            <input dir="ltr" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} className={field} required maxLength={256} disabled={busy} value={password} onChange={e => setPassword(e.target.value)} />
          </label>
          <p className="text-xs text-slate-600 dark:text-slate-300">{l.rule}</p>
          <button className={button} type="submit" disabled={busy}>{busy ? l.working : mode === 'login' ? l.login : l.register}</button>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      {auth.status === 'enabled' && <p className="text-xs text-slate-600 dark:text-slate-300">{l.memory}</p>}
      <p className="text-xs text-slate-600 dark:text-slate-300">{l.payment}</p>
    </section>
  );
}
