import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAdmin } from '@/lib/admin';
import { discard, release, type ReviewResult } from '@/lib/spam/quarantine';

type Ctx = { params: Promise<{ id: string }> };

const STATUS: Record<ReviewResult, number> = { done: 200, not_found: 404, booking_expired: 409 };

async function review(req: NextRequest, ctx: Ctx, action: (id: string) => Promise<ReviewResult>) {
  const auth = requireAdmin(req);
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  if (!mongoose.isValidObjectId(id)) return NextResponse.json({ result: 'not_found' }, { status: 404 });
  try {
    const result = await action(id);
    return NextResponse.json({ result }, { status: STATUS[result] });
  } catch (err) {
    console.error('[admin/spam] review failed:', err instanceof Error ? err.message : err);
    return NextResponse.json({ result: 'failed' }, { status: 500 });
  }
}

/** Not spam: send the emails (and confirm the booking) as if it had just been submitted. */
export async function POST(req: NextRequest, ctx: Ctx) {
  return review(req, ctx, (id) => release(id, req.nextUrl.origin));
}

/** Spam: delete it. */
export async function DELETE(req: NextRequest, ctx: Ctx) {
  return review(req, ctx, discard);
}
