import mongoose from 'mongoose';
import { NextRequest } from 'next/server';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { background, bot, botidMock, enquiry, mail, newIp, post, reset, sent, settle, setup, status } from './helpers';

vi.mock('next/server', async (original) => (await import('./helpers')).nextServerMock(await original()));
vi.mock('botid/server', async () => (await import('./helpers')).botidMock);
vi.mock('resend', async () => (await import('./helpers')).resendMock);

import { POST as contact } from '@/app/api/contact/route';
import { POST as apply } from '@/app/api/careers/apply/route';
import { POST as book } from '@/app/api/booking/route';
import { DELETE as cancelBooking } from '@/app/api/booking/[id]/route';
import { POST as otp } from '@/app/api/auth/otp/send/route';
import { POST as registerUser } from '@/app/api/register/route';
import { POST as voice } from '@/app/api/voice-agent/route';
import { GET as listSpam } from '@/app/api/admin/spam/route';
import { DELETE as discardSpam, POST as releaseSpam } from '@/app/api/admin/spam/[id]/route';
import { getFreeSlots } from '@/lib/booking/availability';
import { signJwtToken } from '@/lib/jwt';
import { HONEYPOT_FIELD } from '@/lib/spam/shared';
import Booking from '@/models/Booking';
import QuarantinedSubmission from '@/models/QuarantinedSubmission';
import SpamStat from '@/models/SpamStat';
import User from '@/models/User';

const isBot = () => { bot.verdict = () => ({ isBot: true }); };
const logs: string[] = [];

beforeAll(async () => {
  for (const level of ['info', 'warn', 'error'] as const) vi.spyOn(console, level).mockImplementation((...args) => { logs.push(args.join(' ')); });
  await setup();
});
beforeEach(async () => { await reset(); logs.length = 0; });
afterAll(async () => { await settle(); await mongoose.disconnect(); });

function application(overrides: Record<string, string> = {}, cvName = 'cv.pdf') {
  const { name, email } = enquiry();
  const form = new FormData();
  const fields = { name, email, phone: '+389 70 000 000', jobTitle: 'Cloud Engineer', jobSlug: 'cloud-engineer', why: 'I love infrastructure.', cover: '', [HONEYPOT_FIELD]: '', elapsedMs: '60000', ...overrides };
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  form.append('cv', new File(['%PDF-1.4 test'], cvName, { type: 'application/pdf' }));
  return form;
}

async function booking(overrides: Record<string, unknown> = {}) {
  const { slots } = await getFreeSlots(Date.now());
  const { topic, ...person } = enquiry();
  return { service: 'ai', start: new Date(slots[0]).toISOString(), timeZone: 'Europe/Zurich', requestId: crypto.randomUUID(), ...person, ...overrides };
}

const admin = (method = 'GET', id = '', email = 'admin@example.com') =>
  new NextRequest(`https://nativeai.cloud/api/admin/spam/${id}`, { method, headers: { authorization: `Bearer ${signJwtToken({ email })}` } });
const params = (id: string) => ({ params: Promise.resolve({ id }) });

describe('legitimate submissions', () => {
  it('contact: sends one email with the visitor as reply-to', async () => {
    await status(contact(post('/api/contact', enquiry({ email: 'li@example.com', name: '李小龙', message: '您好，我们想了解云迁移服务。' }))), 200);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ replyTo: 'li@example.com', subject: 'New consultation request — 李小龙' });
    expect(sent[0].html).toContain('您好，我们想了解云迁移服务。');
  });

  it('contact: works for the short lead forms and for pages cached before this release', async () => {
    await status(contact(post('/api/contact', { name: 'Jane Smith', email: 'a@example.com', topic: 'AI Accelerator', website: '' })), 200);
    expect(sent).toHaveLength(1);
  });

  it('careers: emails the team with the CV and confirms to the applicant, with input escaped', async () => {
    await status(apply(post('/api/careers/apply', application({ why: '<img src=x>' }))), 200);
    expect(sent).toHaveLength(2);
    expect(sent[0].attachments[0]).toMatchObject({ filename: 'cv.pdf' });
    expect(sent[0].html).toContain('&lt;img src=x&gt;');
    expect(sent[1].subject).toBe("We've received your application — Cloud Engineer");
  });

  it('careers: one cover letter for four jobs is not a duplicate', async () => {
    const cover = 'I have run production Kubernetes clusters for eight years and would love to join.';
    for (const jobSlug of ['a', 'b', 'c', 'd']) {
      await status(apply(post('/api/careers/apply', application({ cover, jobSlug, email: 'same@example.com' }))), 200);
    }
    expect(sent).toHaveLength(8);
  });

  it('booking: reserves the time, emails both sides, and a retried request returns the same booking', async () => {
    const body = await booking();
    const ip = newIp();
    const first = await (await status(book(post('/api/booking', body, ip)), 201)).json();
    for (let i = 0; i < 4; i++) {
      const again = await (await status(book(post('/api/booking', body, ip)), 200)).json();
      expect(again.booking.id).toBe(first.booking.id);
    }
    await settle();
    expect(sent).toHaveLength(2);
  });
});

describe('bots', () => {
  it('a confirmed bot is refused on every public endpoint, with nothing sent or stored', async () => {
    isBot();
    const calls: [string, Promise<Response>][] = [
      ['contact', contact(post('/api/contact', enquiry()))],
      ['careers', apply(post('/api/careers/apply', application()))],
      ['booking', book(post('/api/booking', await booking()))],
      ['otp', otp(post('/api/auth/otp/send', { email: 'x@example.com' }))],
      ['register', registerUser(post('/api/register', { username: 'x', email: 'x@example.com', password: 'secret1' }) as any)],
      ['voice', voice(post('/api/voice-agent', { message: 'hi' }))],
    ];
    for (const [, call] of calls) await status(call, 403);
    await settle();
    expect(sent).toHaveLength(0);
    expect(await Booking.countDocuments()).toBe(0);
    expect(await User.countDocuments()).toBe(0);
    expect(await QuarantinedSubmission.countDocuments()).toBe(0);
  });

  it('pins BotID to the free Basic level', async () => {
    await contact(post('/api/contact', enquiry()));
    expect(botidMock.checkBotId).toHaveBeenCalledWith({ advancedOptions: { checkLevel: 'basic' } });
  });

  it.each([['throws', () => { throw new Error('no OIDC token'); }], ['answers without a verdict', () => ({ isBot: undefined })]])(
    'visitors still get through when BotID %s', async (_, verdict) => {
      bot.verdict = verdict;
      await status(contact(post('/api/contact', enquiry())), 200);
      expect(sent).toHaveLength(1);
      expect(logs.join()).toContain('"check":"botid"');
    });

  it('blocks obvious spam posted straight to the API even when BotID misses it', async () => {
    await status(contact(post('/api/contact', { name: 'OlHrcuPRYXJuTsaQkJK', email: 'q@example.com', topic: 'WpQxRvBnTkLmZ', message: 'zYkQhXlTmOaPwVb', elapsedMs: 5 })), 403);
    expect(sent).toHaveLength(0);
  });

  it('rejects malformed bodies', async () => {
    await status(contact(post('/api/contact', { name: { $gt: '' } })), 400);
    await status(registerUser(post('/api/register', { username: 'x', email: { $gt: '' }, password: 'x' }) as any), 400);
    await status(otp(post('/api/auth/otp/send', { email: ['a@b.co'] })), 400);
    await status(apply(post('/api/careers/apply', application({}, 'malware.exe'))), 400);
  });
});

describe('quarantine', () => {
  const suspicious = () => enquiry({ [HONEYPOT_FIELD]: 'filled' });

  it('holds the message, tells the sender nothing, and sends it once when released', async () => {
    await status(contact(post('/api/contact', suspicious())), 200);
    expect(sent).toHaveLength(0);

    const { items } = await (await listSpam(admin())).json();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ form: 'contact', reasons: ['honeypot'], fields: { name: 'Jane Smith' } });

    const { id } = items[0];
    const results = await Promise.all([releaseSpam(admin('POST', id), params(id)), releaseSpam(admin('POST', id), params(id))]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 404]);
    expect(sent).toHaveLength(1);
    expect(await QuarantinedSubmission.countDocuments()).toBe(0);
  });

  it('keeps the entry when sending fails on release', async () => {
    await contact(post('/api/contact', suspicious()));
    const id = String((await QuarantinedSubmission.findOne())._id);
    mail.fail = true;
    expect((await releaseSpam(admin('POST', id), params(id))).status).toBe(500);
    expect((await QuarantinedSubmission.findById(id)).status).toBe('pending');
  });

  it('careers: the CV survives the review', async () => {
    await status(apply(post('/api/careers/apply', application({ [HONEYPOT_FIELD]: 'x' }))), 200);
    const id = String((await QuarantinedSubmission.findOne())._id);
    expect((await releaseSpam(admin('POST', id), params(id))).status).toBe(200);
    expect(sent[0].attachments[0].content.toString()).toBe('%PDF-1.4 test');
  });

  it('booking: stays an unconfirmed request without emails until released', async () => {
    const body = await booking({ [HONEYPOT_FIELD]: 'x' });
    const res = await (await status(book(post('/api/booking', body)), 201)).json();
    await settle();
    expect(res.booking.status).toBe('pending');
    expect(sent).toHaveLength(0);
    const id = String((await QuarantinedSubmission.findOne())._id);
    expect((await releaseSpam(admin('POST', id), params(id))).status).toBe(200);
    expect(sent).toHaveLength(2);
    expect((await Booking.findOne()).held).toBe(false);
  });

  it('booking: cancelling a held booking emails nobody, and discarding frees the time', async () => {
    const res = await (await book(post('/api/booking', await booking({ [HONEYPOT_FIELD]: 'x' })))).json();
    const url = new URL(res.manageUrl);
    const cancelUrl = `https://nativeai.cloud/api/booking/${url.searchParams.get('b')}?t=${url.searchParams.get('t')}`;
    await status(cancelBooking(new Request(cancelUrl, { method: 'DELETE' }), params(url.searchParams.get('b')!)), 200);

    await book(post('/api/booking', await booking({ [HONEYPOT_FIELD]: 'x' })));
    const held = await Booking.findOne({ active: true });
    const item = await QuarantinedSubmission.findOne({ 'payload.bookingId': String(held._id) });
    expect((await discardSpam(admin('DELETE', String(item._id)), params(String(item._id)))).status).toBe(200);
    expect(await Booking.countDocuments({ active: true })).toBe(0);
    await settle();
    expect(sent).toHaveLength(0);
  });

  it('is only visible to the administrator', async () => {
    expect((await listSpam(admin('GET', '', 'someone@example.com'))).status).toBe(403);
    expect((await releaseSpam(admin('POST', 'x', 'someone@example.com'), params('x'))).status).toBe(403);
  });
});

describe('duplicates', () => {
  it('the same message from changing senders is held from the fourth time on', async () => {
    const message = 'Hello, we offer the best outsourcing team for your company at half the price.';
    for (let i = 0; i < 3; i++) await status(contact(post('/api/contact', enquiry({ message }))), 200);
    expect(sent).toHaveLength(3);
    await status(contact(post('/api/contact', enquiry({ message: `  ${message.toUpperCase()} ` }))), 200);
    expect(sent).toHaveLength(3);
    expect((await QuarantinedSubmission.findOne()).reasons).toEqual(['repeated_many']);
  });

  it('short common messages from different people are not duplicates', async () => {
    for (let i = 0; i < 6; i++) await status(contact(post('/api/contact', enquiry({ message: 'Please call me' }))), 200);
    expect(sent).toHaveLength(6);
  });
});

describe('rate limits', () => {
  it('3 submissions per IP in 15 minutes, across all lead forms', async () => {
    const ip = newIp();
    await status(contact(post('/api/contact', enquiry(), ip)), 200);
    await status(apply(post('/api/careers/apply', application(), ip)), 200);
    await status(book(post('/api/booking', await booking(), ip)), 201);
    const res = await status(contact(post('/api/contact', enquiry(), ip)), 429);
    const wait = Number(res.headers.get('Retry-After'));
    expect(wait).toBeGreaterThan(14 * 60);
    expect(wait).toBeLessThanOrEqual(15 * 60);
    await status(contact(post('/api/contact', enquiry())), 200); // someone else is unaffected
  });

  it('5 submissions per email in an hour, whatever the IP or +tag', async () => {
    for (let i = 0; i < 5; i++) await status(contact(post('/api/contact', enquiry({ email: `Same+${i}@example.com` }))), 200);
    await status(contact(post('/api/contact', enquiry({ email: 'same@example.com' }))), 429);
    expect(sent).toHaveLength(5);
  });

  it('bots cannot use up the quota of someone else’s email address', async () => {
    isBot();
    for (let i = 0; i < 6; i++) await status(contact(post('/api/contact', enquiry({ email: 'victim@example.com' }))), 403);
    bot.verdict = () => ({ isBot: false });
    await status(contact(post('/api/contact', enquiry({ email: 'victim@example.com' }))), 200);
  });

  it('a failure on our side does not count', async () => {
    const ip = newIp();
    const body = enquiry();
    mail.fail = true;
    for (let i = 0; i < 5; i++) await status(contact(post('/api/contact', body, ip)), 500);
    mail.fail = false;
    await status(contact(post('/api/contact', body, ip)), 200);
    expect(sent).toHaveLength(1);
  });

  it('a time that was just taken does not count', async () => {
    const ip = newIp();
    const body = await booking({ start: '2020-01-01T10:00:00.000Z' });
    for (let i = 0; i < 5; i++) await status(book(post('/api/booking', body, ip)), 409);
    await status(book(post('/api/booking', await booking(), ip)), 201);
  });

  it('invalid requests are capped too', async () => {
    const ip = newIp();
    for (let i = 0; i < 20; i++) await status(contact(post('/api/contact', {}, ip)), 400);
    await status(contact(post('/api/contact', {}, ip)), 429);
  });

  it('sign-in codes: limited, with a sentence the page can show', async () => {
    const ip = newIp();
    for (let i = 0; i < 3; i++) await status(otp(post('/api/auth/otp/send', { email: `u${i}@example.com` }, ip)), 200);
    const res = await status(otp(post('/api/auth/otp/send', { email: 'u9@example.com' }, ip)), 429);
    expect((await res.json()).error).toMatch(/^Too many attempts/);
  });
});

describe('logging', () => {
  it('records outcomes and reasons but no personal data', async () => {
    const ip = newIp();
    const body = enquiry({ [HONEYPOT_FIELD]: 'x', name: 'Zelda Fitzgerald' });
    await contact(post('/api/contact', body, ip));
    isBot();
    await contact(post('/api/contact', enquiry(), ip));
    await Promise.all(background);

    const lines = logs.join('\n');
    expect(lines).toContain('"outcome":"quarantined","score":60,"reasons":["honeypot"]');
    expect(lines).toContain('"outcome":"blocked"');
    for (const secret of [ip, String(body.email), 'Zelda', String(body.message)]) expect(lines).not.toContain(secret);

    const stats = Object.fromEntries((await SpamStat.find().lean<any[]>()).map((s) => [`${s.kind}:${s.key}`, s.count]));
    expect(stats).toEqual({ 'outcome:quarantined': 1, 'reason:honeypot': 1, 'outcome:blocked': 1, 'reason:botid': 1 });
    const stored = JSON.stringify(await mongoose.connection.db!.collection('ratelimits').find().toArray());
    expect(stored).not.toContain(ip);
  });
});
