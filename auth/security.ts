import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';

const params = { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };
let active = 0;
export class HashBusy extends Error {}
function derive(password: string, salt: Buffer): Promise<Buffer> {
  // Bound simultaneous memory-intensive operations; never queue unlimited work.
  if (active >= 2) return Promise.reject(new HashBusy());
  active++;
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, params, (err, key) => {
      active--;
      if (err) reject(err); else resolve(key);
    });
  });
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)) return null;
  return email;
}
export function validPassword(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 256 &&
    [...value].length >= 15 && [...value].length <= 128 && Buffer.byteLength(value) <= 512;
}
const prefix = 'scrypt-v1';
const dummy = prefix + ':' + '00'.repeat(16) + ':' + '00'.repeat(64);
export async function hashPassword(password: string): Promise<string> {
  if (!validPassword(password)) throw new Error('INVALID_PASSWORD');
  const salt = randomBytes(16);
  const key = await derive(password, salt);
  return [prefix, salt.toString('hex'), key.toString('hex')].join(':');
}
export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  if (!validPassword(password)) return false;
  const match = /^scrypt-v1:([a-f0-9]{32}):([a-f0-9]{128})$/.exec(stored ?? '');
  const parts = (match ?? /^scrypt-v1:([a-f0-9]{32}):([a-f0-9]{128})$/.exec(dummy)!);
  const key = await derive(password, Buffer.from(parts[1], 'hex'));
  const equal = timingSafeEqual(key, Buffer.from(parts[2], 'hex'));
  return !!match && equal;
}
export const issueToken = () => randomBytes(32).toString('base64url');
export const tokenDigest = (token: string) => createHash('sha256').update(token).digest('hex');
export function bearer(header: unknown): string | null {
  if (typeof header !== 'string') return null;
  return /^Bearer ([A-Za-z0-9_-]{43})$/.exec(header)?.[1] ?? null;
}

// Process-local guard, in addition to bounded hash concurrency. Not a distributed
// production rate limiter; the production feature remains unavailable.
export class AttemptLimiter {
  private entries = new Map<string, { count: number; until: number }>();
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly capacity: number;
  constructor(limit: number, windowMs: number, capacity = 4096) {
    this.limit = limit; this.windowMs = windowMs; this.capacity = capacity;
  }
  allow(key: string, now = Date.now()): boolean {
    for (const [k, entry] of this.entries) if (entry.until <= now) this.entries.delete(k);
    let entry = this.entries.get(key);
    if (!entry) {
      if (this.entries.size >= this.capacity) return false;
      entry = { count: 0, until: now + this.windowMs };
      this.entries.set(key, entry);
    }
    if (entry.count >= this.limit) return false;
    entry.count++;
    return true;
  }
}
