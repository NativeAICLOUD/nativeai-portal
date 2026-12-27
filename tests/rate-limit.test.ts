import mongoose from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { clientIp, consume, protectionQuery } from '@/lib/rate-limit';
import { reset, setup } from './helpers';

const LIMIT = { limit: 3, windowMs: 15 * 60_000 };

beforeAll(setup);
beforeEach(reset);
afterAll(() => mongoose.disconnect());

describe('sliding window', () => {
  it('lets exactly the limit through when requests arrive in parallel', async () => {
    const hits = await Promise.all(Array.from({ length: 25 }, () => consume('t', 'parallel', LIMIT)));
    expect(hits.filter((h) => h.allowed)).toHaveLength(3);
  });

  it('frees one place at a time, and refused attempts do not extend the wait', async () => {
    const start = Date.now();
    const at = (minutes: number) => consume('t', 'slide', LIMIT, start + minutes * 60_000);
    expect([(await at(0)).allowed, (await at(5)).allowed, (await at(10)).allowed]).toEqual([true, true, true]);
    expect(await at(14)).toMatchObject({ allowed: false, retryAfterSeconds: 60 });
    expect((await at(15.1)).allowed).toBe(true);
    expect((await at(15.2)).allowed).toBe(false);
  });

  it('still works when only MONGO_URL is configured', async () => {
    vi.stubEnv('AUTH_SECRET', '');
    vi.stubEnv('SPAM_HASH_SECRET', '');
    const hits = [];
    for (let i = 0; i < 4; i++) hits.push((await consume('t', 'no-secret', LIMIT)).allowed);
    vi.unstubAllEnvs();
    expect(hits).toEqual([true, true, true, false]);
  });

  it('undo gives the place back', async () => {
    for (let i = 0; i < 5; i++) {
      const hit = await consume('t', 'undo', LIMIT);
      expect(hit.allowed).toBe(true);
      await hit.undo();
    }
  });
});

describe('client address', () => {
  const ip = (value: string) => clientIp(new Request('https://x.test', { headers: { 'x-forwarded-for': value } }));
  it('uses the first hop and groups IPv6 by network', () => {
    expect(ip('198.51.100.7, 10.0.0.1')).toBe('198.51.100.7');
    expect(ip('::ffff:198.51.100.7')).toBe('198.51.100.7');
    expect(ip('2001:db8:1:2:aaaa::1')).toBe(ip('2001:0DB8:0001:0002:ffff:1:2:3'));
    expect(ip('2001:db8:1:3::1')).not.toBe(ip('2001:db8:1:2::1'));
    expect(clientIp(new Request('https://x.test'))).toBeNull();
  });
});

it('after a database failure, the next checks do not wait again', async () => {
  const work = vi.fn(async () => { throw new Error('down'); });
  await expect(protectionQuery(work)).rejects.toThrow('down');
  await expect(protectionQuery(work)).rejects.toThrow('skipped');
  expect(work).toHaveBeenCalledTimes(1);
});
