import { NextResponse, after } from 'next/server';
import { checkBotId } from 'botid/server';
import db from '@/lib/db';
import { clientIp, consume, privateHash, protectionQuery, withTimeout, type Hit, type Limit } from '@/lib/rate-limit';
import SpamFingerprint from '@/models/SpamFingerprint';
import SpamStat from '@/models/SpamStat';
import { BLOCK_AT, QUARANTINE_AT, scoreSubmission, type SpamInput } from './detect';

/*
 * The one gate every public submission passes before anything is emailed or stored.
 *
 *   1. submissions per IP      → limited
 *   2. BotID verdict           → blocked
 *   3. combined content score  → blocked, or quarantined for a person to review
 *   4. submissions per email   → limited (counted last, so bots cannot use up someone else's quota)
 *
 * If BotID or the database is unavailable that check is skipped and logged: an outage must not
 * turn customers away.
 */

export type FormName = 'contact' | 'careers' | 'booking' | 'otp' | 'register' | 'comment' | 'blog' | 'voice' | 'booking_manage' | 'booking_track' | 'booking_availability';

const MINUTE = 60_000;
export const PER_IP: Limit = { limit: 3, windowMs: 15 * MINUTE };
export const PER_EMAIL: Limit = { limit: 5, windowMs: 60 * MINUTE };
/** Cap on requests of any kind, valid or not — stops floods that never become a submission. */
const ATTEMPTS: Limit = { limit: 20, windowMs: 15 * MINUTE };
const DUPLICATE_WINDOW_MS = 24 * 60 * MINUTE;
const BOTID_TIMEOUT_MS = 4000;

type Outcome = 'accepted' | 'quarantined' | 'blocked' | 'limited' | 'released' | 'discarded';

type GuardInput = {
  form: FormName;
  /** Forms with the same scope share their limits. The lead forms count together. */
  scope?: string;
  email: string;
  /** Free text to score. Leave out for forms without any, such as sign-in. */
  content?: Omit<SpamInput, 'timesSeen'> & {
    /** Separates legitimately repeated text, e.g. one cover letter sent for several jobs. */
    dedupeScope?: string;
  };
};

export type Passed = {
  action: 'allow' | 'quarantine';
  score: number;
  reasons: string[];
  /** Gives the attempt back when the submission failed on our side, so a retry is not punished. */
  refund: () => Promise<void>;
};
export type GuardResult = Passed | { action: 'deny'; response: NextResponse };

/* ── Logging and statistics ── */

function log(level: 'info' | 'warn' | 'error', entry: Record<string, unknown>) {
  console[level](JSON.stringify({ event: 'spam_guard', ...entry }));
}

function unavailable(form: FormName, check: string, err: unknown) {
  log('error', { form, outcome: 'check_unavailable', check, error: err instanceof Error ? err.message : 'unknown' });
}

/** One structured log line plus daily counters. Never contains names, emails, messages or raw IPs. */
export function report(form: FormName, outcome: Outcome, details: { score?: number; reasons?: string[]; request?: Request } = {}) {
  const { score = 0, reasons = [], request } = details;
  let visitor: string | undefined;
  try {
    const ip = request && clientIp(request);
    if (ip) visitor = privateHash(`ip:${ip}`).slice(0, 12);
  } catch { /* no secret configured — already reported by the limiter */ }
  log(outcome === 'blocked' || outcome === 'limited' ? 'warn' : 'info', { form, outcome, score, reasons, visitor });

  after(async () => {
    try {
      await db.connect();
      const day = new Date().toISOString().slice(0, 10);
      const entries = [{ kind: 'outcome', key: outcome as string }, ...reasons.map((key) => ({ kind: 'reason', key }))];
      await SpamStat.bulkWrite(entries.map((entry) => ({
        updateOne: { filter: { day, form, ...entry }, update: { $inc: { count: 1 } }, upsert: true },
      })) as any, { ordered: false });
    } catch (err) {
      unavailable(form, 'statistics', err);
    }
  });
}

/* ── Responses ── */

function limited(form: FormName, reason: string, hit: Hit, request: Request): NextResponse {
  report(form, 'limited', { reasons: [reason], request });
  return NextResponse.json({ error: 'rate_limited' }, { status: 429, headers: { 'Retry-After': String(hit.retryAfterSeconds) } });
}

function blocked(form: FormName, score: number, reasons: string[], request: Request): NextResponse {
  report(form, 'blocked', { score, reasons, request });
  // Deliberately vague: the reason goes to the log, not to the sender.
  return NextResponse.json({ error: 'invalid_request' }, { status: 403 });
}

/* ── Individual checks ── */

async function countByIp(form: FormName, scope: string, limit: Limit, request: Request): Promise<Hit | null> {
  const ip = clientIp(request);
  if (!ip) return null; // only happens outside Vercel; a shared "unknown" bucket would lock everyone out
  try {
    return await protectionQuery(() => consume(scope, `ip:${ip}`, limit));
  } catch (err) {
    unavailable(form, 'rate_limit', err);
    return null;
  }
}

/** Distributed per-IP limit on its own, for endpoints that are not submissions. Returns the 429 when over it. */
export async function limitByIp(request: Request, form: FormName, limit: Limit = ATTEMPTS): Promise<NextResponse | null> {
  const hit = await countByIp(form, `attempt:${form}`, limit, request);
  return hit && !hit.allowed ? limited(form, 'ip_attempts', hit, request) : null;
}

/** Asks BotID about the current request. Returns the 403 for a confirmed bot. */
export async function denyBots(request: Request, form: FormName): Promise<NextResponse | null> {
  try {
    const verdict = await withTimeout(checkBotId({ advancedOptions: { checkLevel: 'basic' } }), BOTID_TIMEOUT_MS);
    // An error from the BotID service comes back as an object without a verdict.
    if (typeof verdict.isBot !== 'boolean') throw new Error('no verdict');
    return verdict.isBot ? blocked(form, BLOCK_AT, ['botid'], request) : null;
  } catch (err) {
    unavailable(form, 'botid', err);
    return null;
  }
}

const normalize = (text: string) => text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();

/** Long messages are recognised whoever sends them; short ones ("Please call me") only from the same person. */
function fingerprint(email: string, content: NonNullable<GuardInput['content']>): string {
  const message = normalize(content.message ?? '');
  const identity = message.length >= 40 ? '' : [email, content.name, ...(content.other ?? [])].map((v) => normalize(v ?? '')).join('|');
  return privateHash(['content', content.dedupeScope ?? '', identity, message].join('|'));
}

async function countDuplicate(form: FormName, _id: string): Promise<{ timesSeen: number; undo: () => Promise<void> }> {
  const none = { timesSeen: 1, undo: async () => {} };
  try {
    return await protectionQuery(async () => {
      await db.connect();
      const run = () => SpamFingerprint.findOneAndUpdate(
        { _id },
        { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(Date.now() + DUPLICATE_WINDOW_MS) } },
        { upsert: true, new: true },
      );
      const doc = await run().catch((err: any) => { if (err?.code === 11000) return run(); throw err; });
      return { timesSeen: doc.count as number, undo: async () => { await SpamFingerprint.updateOne({ _id }, { $inc: { count: -1 } }); } };
    });
  } catch (err) {
    unavailable(form, 'duplicates', err);
    return none;
  }
}

/** Mail providers treat name+tag@ as the same mailbox, so the limit does too. */
function emailKey(email: string): string {
  const [local, domain] = email.trim().toLowerCase().split('@');
  return `email:${local.split('+')[0]}@${domain}`;
}

/* ── The gate ── */

export async function guardSubmission(request: Request, input: GuardInput): Promise<GuardResult> {
  const { form, email, content, scope = form } = input;
  const undo: (() => Promise<void>)[] = [];

  const ipHit = await countByIp(form, `submit:${scope}`, PER_IP, request);
  if (ipHit && !ipHit.allowed) return { action: 'deny', response: limited(form, 'ip_limit', ipHit, request) };
  if (ipHit) undo.push(ipHit.undo);

  const bot = await denyBots(request, form);
  if (bot) return { action: 'deny', response: bot };

  let score = 0;
  let reasons: string[] = [];
  if (content) {
    let timesSeen = 1;
    try {
      const duplicate = await countDuplicate(form, fingerprint(email, content));
      timesSeen = duplicate.timesSeen;
      undo.push(duplicate.undo);
    } catch (err) {
      unavailable(form, 'duplicates', err);
    }
    ({ score, reasons } = scoreSubmission({ ...content, timesSeen }));
    if (score >= BLOCK_AT) return { action: 'deny', response: blocked(form, score, reasons, request) };
  }

  try {
    const emailHit = await protectionQuery(() => consume(`submit:${scope}`, emailKey(email), PER_EMAIL));
    if (!emailHit.allowed) return { action: 'deny', response: limited(form, 'email_limit', emailHit, request) };
    undo.push(emailHit.undo);
  } catch (err) {
    unavailable(form, 'rate_limit', err);
  }

  const action = score >= QUARANTINE_AT ? 'quarantine' : 'allow';
  report(form, action === 'allow' ? 'accepted' : 'quarantined', { score, reasons, request });
  return {
    action,
    score,
    reasons,
    refund: async () => {
      await Promise.all(undo.map((fn) => fn())).catch((err) => unavailable(form, 'refund', err));
    },
  };
}
