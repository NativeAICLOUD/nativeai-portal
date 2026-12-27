import { NextRequest, NextResponse } from 'next/server';
import db from '@/lib/db';
import { requireAdmin } from '@/lib/admin';
import Booking from '@/models/Booking';
import QuarantinedSubmission from '@/models/QuarantinedSubmission';
import SpamStat from '@/models/SpamStat';

/** Submissions waiting for review, plus spam totals for the last `days` days (default 30). */
export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if (!auth.ok) return auth.response;

  const days = Math.min(Math.max(Number(req.nextUrl.searchParams.get('days')) || 30, 1), 365);
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

  try {
    await db.connect();
    const [items, totals] = await Promise.all([
      QuarantinedSubmission.find({}).select('-attachment.content').sort({ createdAt: -1 }).limit(200).lean<any[]>(),
      SpamStat.aggregate([
        { $match: { day: { $gte: since } } },
        { $group: { _id: { form: '$form', kind: '$kind', key: '$key' }, count: { $sum: '$count' } } },
        { $project: { _id: 0, form: '$_id.form', kind: '$_id.kind', key: '$_id.key', count: 1 } },
        { $sort: { count: -1 } },
      ]),
    ]);

    const bookings = await Booking.find({ _id: { $in: items.filter((i) => i.form === 'booking').map((i) => i.payload.bookingId) } }).lean<any[]>();
    const byId = new Map(bookings.map((b) => [String(b._id), b]));

    return NextResponse.json({
      since,
      totals,
      items: items.map(({ _id, form, score, reasons, payload, attachment, createdAt }) => {
        const b = form === 'booking' ? byId.get(payload.bookingId) : null;
        return {
          id: String(_id), form, score, reasons, createdAt,
          attachment: attachment?.filename ?? null,
          fields: b
            ? { name: b.name, email: b.email, company: b.company, phone: b.phone, time: b.startsAt.toISOString(), message: b.message }
            : payload,
        };
      }),
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('[admin/spam] list failed:', err instanceof Error ? err.message : err);
    return NextResponse.json(null, { status: 500 });
  }
}
