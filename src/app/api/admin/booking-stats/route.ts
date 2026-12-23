import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import { requireAdmin } from '@/lib/admin';
import BookingFunnelStat from '@/models/BookingFunnelStat';

/** Booking-funnel totals for the last `days` days (default 30): views per step, completions, abandonment per step. */
export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if (!auth.ok) return auth.response;

  const days = Math.min(Math.max(Number(req.nextUrl.searchParams.get('days')) || 30, 1), 365);
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

  try {
    await db.connect();
    const totals = await BookingFunnelStat.aggregate([
      { $match: { day: { $gte: since } } },
      { $group: { _id: { event: '$event', step: '$step' }, count: { $sum: '$count' } } },
      { $project: { _id: 0, event: '$_id.event', step: '$_id.step', count: 1 } },
      { $sort: { event: 1, step: 1 } },
    ]);
    return NextResponse.json({ since, totals });
  } catch {
    return NextResponse.json(null, { status: 500 });
  }
}
