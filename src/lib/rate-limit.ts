/*
 * Best-effort per-instance rate limiter (same approach as the voice-agent route).
 * Fluid Compute reuses instances, so this stops a single client hammering an endpoint;
 * it is not a global limit — use Vercel Firewall rules for that.
 */
export function createRateLimiter({ limit, windowMs }: { limit: number; windowMs: number }) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  /** Returns true when the caller is over the limit. */
  return function rateLimited(key: string): boolean {
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || entry.resetAt < now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      if (hits.size > 5000) for (const [k, v] of hits) if (v.resetAt < now) hits.delete(k);
      return false;
    }
    entry.count += 1;
    return entry.count > limit;
  };
}

export function clientIp(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}
