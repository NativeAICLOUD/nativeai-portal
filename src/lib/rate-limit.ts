import { createHmac, randomBytes } from 'crypto';
import db from '@/lib/db';
import RateLimit from '@/models/RateLimit';

/*
 * Sliding-window rate limiter shared by all serverless instances, backed by MongoDB.
 * Check and count happen in one atomic update, so parallel requests cannot slip past the limit.
 */

export type Limit = { limit: number; windowMs: number };
export type Hit = { allowed: boolean; retryAfterSeconds: number; undo: () => Promise<void> };

/** How long a request waits for the database before protection carries on without it. */
const DB_TIMEOUT_MS = 3000;

export function withTimeout<T>(work: Promise<T>, ms = DB_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms);
  });
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer));
}

let databaseDownUntil = 0;

/**
 * Runs a protection query. After a failure the next few seconds skip straight to the caller's
 * fallback, so a visitor does not sit through one timeout per check while the database is down.
 */
export async function protectionQuery<T>(work: () => Promise<T>): Promise<T> {
  if (Date.now() < databaseDownUntil) throw new Error('skipped after a recent database failure');
  try {
    return await withTimeout(work());
  } catch (err) {
    databaseDownUntil = Date.now() + 5000;
    throw err;
  }
}

/** Keyed hash, so IPs, emails and content are never stored or logged and cannot be guessed back. */
export function privateHash(value: string): string {
  // The connection string is a secret too, and always present where the limiter can work at all —
  // so a forgotten variable never switches rate limiting off.
  const secret = process.env.SPAM_HASH_SECRET || process.env.AUTH_SECRET || process.env.MONGO_URL;
  if (!secret) throw new Error('SPAM_HASH_SECRET, AUTH_SECRET or MONGO_URL must be set');
  return createHmac('sha256', secret).update(`spam:${value}`).digest('base64url');
}

export async function consume(scope: string, value: string, { limit, windowMs }: Limit, now = Date.now()): Promise<Hit> {
  await db.connect();
  const _id = `${scope}:${privateHash(value)}`;
  const id = randomBytes(9).toString('hex');
  const run = () => RateLimit.collection.findOneAndUpdate(
    { _id: _id as any },
    [
      { $set: { hits: { $filter: { input: { $ifNull: ['$hits', []] }, cond: { $gt: ['$$this.t', now - windowMs] } } } } },
      {
        $set: {
          hits: { $cond: [{ $lt: [{ $size: '$hits' }, limit] }, { $concatArrays: ['$hits', [{ i: id, t: now }]] }, '$hits'] },
          expiresAt: new Date(now + windowMs),
        },
      },
    ],
    { upsert: true, returnDocument: 'after' },
  );
  // Two first requests can race to create the document; the loser simply tries again.
  const doc = await run().catch((err) => { if (err?.code === 11000) return run(); throw err; });

  const hits = (doc?.hits ?? []) as { i: string; t: number }[];
  const allowed = hits.some((hit) => hit.i === id);
  return {
    allowed,
    retryAfterSeconds: allowed ? 0 : Math.max(1, Math.ceil((hits[0].t + windowMs - now) / 1000)),
    undo: async () => { await RateLimit.collection.updateOne({ _id: _id as any }, { $pull: { hits: { i: id } } } as any); },
  };
}

/**
 * The client address set by Vercel's edge (clients cannot forge it there). IPv6 is reduced to its
 * /64 network, because a single connection can use any address in it. Null when unknown.
 */
export function clientIp(request: Request): string | null {
  const raw = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip')?.trim();
  if (!raw) return null;
  const mapped = raw.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped) return mapped[1];
  if (!raw.includes(':')) return raw;
  const [head, tail] = raw.toLowerCase().split('::');
  const start = head ? head.split(':') : [];
  const end = tail ? tail.split(':') : [];
  const groups = tail === undefined ? start : [...start, ...Array(Math.max(0, 8 - start.length - end.length)).fill('0'), ...end];
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}
