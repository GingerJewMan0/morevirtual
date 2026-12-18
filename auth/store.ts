import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import type { LocalAuthConfig } from './config.ts';
import { issueToken, tokenDigest } from './security.ts';

export type Account = { id: string; email: string; tier: 'free' | 'premium' };
export type Credentials = Account & { password_hash: string };
export type SessionResult = { user: Account; token: string; expiresAt: string };
export interface AuthStore {
  findCredentials(email: string): Promise<Credentials | undefined>;
  register(email: string, hash: string): Promise<SessionResult | null>;
  startSession(account: Account): Promise<SessionResult>;
  authenticate(token: string): Promise<Account | undefined>;
  revoke(token: string): Promise<void>;
}

const schema = 'rabvirtual_auth';
const fields = 'id, email, tier';
const account = (row: Account): Account => ({ id: row.id, email: row.email, tier: row.tier });

export function createPgAuthStore(config: LocalAuthConfig) {
  const pool = new Pool({ ...config, ssl: false, max: 4, connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 10000, statement_timeout: 5000, application_name: 'rabvirtual-local-auth' });
  pool.on('error', () => console.error('[auth] Database pool error'));
  async function verify() {
    const result = await pool.query('SELECT current_database() AS db, current_user AS role');
    if (result.rows[0].db !== config.database || result.rows[0].role !== config.user) throw new Error('WRONG_AUTH_DATABASE');
    await pool.query(`SELECT id, email, tier, password_hash FROM ${schema}.users LIMIT 0`);
    await pool.query(`SELECT token_hash, user_id, expires_at, revoked_at FROM ${schema}.sessions LIMIT 0`);
  }
  async function createSession(client: Pick<Pool, 'query'>, user: Account): Promise<SessionResult> {
    const token = issueToken();
    // Store only the digest and use the database clock.
    const result = await client.query(`INSERT INTO ${schema}.sessions(token_hash, user_id, expires_at)
      VALUES ($1, $2, now() + interval '12 hours') RETURNING expires_at`, [tokenDigest(token), user.id]);
    return { user: account(user), token, expiresAt: new Date(result.rows[0].expires_at).toISOString() };
  }
  const store: AuthStore = {
    async findCredentials(email) {
      const r = await pool.query(`SELECT ${fields}, password_hash FROM ${schema}.users WHERE email = $1`, [email]);
      return r.rows[0];
    },
    async register(email, hash) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const r = await client.query(`INSERT INTO ${schema}.users(id,email,password_hash)
          VALUES ($1,$2,$3) ON CONFLICT (email) DO NOTHING RETURNING ${fields}`, [randomUUID(), email, hash]);
        if (!r.rows.length) { await client.query('ROLLBACK'); return null; }
        const session = await createSession(client, r.rows[0]);
        await client.query('COMMIT');
        return session;
      } catch (e) {
        await client.query('ROLLBACK').catch(() => {});
        throw e;
      } finally { client.release(); }
    },
    async startSession(user) {
      await pool.query(`DELETE FROM ${schema}.sessions WHERE user_id=$1
        AND (expires_at<=now() OR revoked_at IS NOT NULL)`, [user.id]);
      return createSession(pool, user);
    },
    async authenticate(token) {
      const r = await pool.query(`SELECT u.id, u.email, u.tier FROM ${schema}.sessions s
        JOIN ${schema}.users u ON u.id=s.user_id
        WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now()`, [tokenDigest(token)]);
      return r.rows.length ? account(r.rows[0]) : undefined;
    },
    async revoke(token) {
      await pool.query(`UPDATE ${schema}.sessions SET revoked_at=now() WHERE token_hash=$1 AND revoked_at IS NULL`, [tokenDigest(token)]);
    }
  };
  return { store, verify, close: () => pool.end() };
}
