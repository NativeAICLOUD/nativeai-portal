import mongoose from 'mongoose';
import { expect, inject, vi } from 'vitest';
import { HONEYPOT_FIELD } from '@/lib/spam/shared';

/* Shared state behind the mocks that each route test file declares with vi.mock. */
export const sent: any[] = [];
export const background: Promise<unknown>[] = [];
export const bot = { verdict: (() => ({ isBot: false })) as () => unknown };
export const mail = { fail: false };

export function nextServerMock(original: typeof import('next/server')) {
  return { ...original, after: (work: () => unknown) => { background.push(Promise.resolve().then(work)); } };
}
export const botidMock = { checkBotId: vi.fn(async () => bot.verdict()) };
export const resendMock = {
  Resend: class {
    emails = { send: async (message: any) => (mail.fail ? { error: { message: 'down' } } : (sent.push(message), { error: null })) };
  },
};

export async function setup() {
  process.env.MONGO_URL = inject('mongoUri') + `test_${process.pid}_${Date.now()}`;
  process.env.AUTH_SECRET = 'test-secret';
  process.env.JWT_SECRET = 'test-secret';
  process.env.RESEND_API_KEY = 're_test';
  process.env.ADMIN_EMAIL = 'admin@example.com';
  await mongoose.connect(process.env.MONGO_URL);
}

export async function reset() {
  await Promise.all(background.splice(0));
  for (const collection of await mongoose.connection.db!.collections()) await collection.deleteMany({});
  sent.length = 0;
  mail.fail = false;
  bot.verdict = () => ({ isBot: false });
  botidMock.checkBotId.mockClear();
}

export async function settle() { await Promise.all(background.splice(0)); }

let nextIp = 1;
export const newIp = () => `203.0.113.${nextIp++}`;

export function post(url: string, body: unknown, ip = newIp()): Request {
  const isForm = body instanceof FormData;
  return new Request(`https://nativeai.cloud${url}`, {
    method: 'POST',
    headers: { 'x-forwarded-for': ip, ...(isForm ? {} : { 'Content-Type': 'application/json' }) },
    body: isForm ? body : JSON.stringify(body),
  });
}

let person = 0;
export const enquiry = (overrides: Record<string, unknown> = {}) => ({
  name: 'Jane Smith',
  email: `jane${++person}@example.com`,
  company: 'Acme',
  topic: 'Cloud-Native Engineering',
  message: `We would like to move our booking system to Azure next spring, project number ${person}.`,
  [HONEYPOT_FIELD]: '',
  elapsedMs: 40_000,
  ...overrides,
});

export async function status(response: Promise<Response>, expected: number) {
  const res = await response;
  expect(res.status, await res.clone().text()).toBe(expected);
  return res;
}
