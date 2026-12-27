'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { toastError, toastSuccess } from '@/app/components/controls/Toast';

type Item = {
  id: string;
  form: string;
  score: number;
  reasons: string[];
  createdAt: string;
  attachment: string | null;
  fields: Record<string, string | undefined>;
};
type Total = { form: string; kind: 'outcome' | 'reason'; key: string; count: number };

const OUTCOMES = ['accepted', 'quarantined', 'blocked', 'limited', 'released'];
const readable = (key: string) => key.replace(/_/g, ' ');

function sum(totals: Total[], kind: Total['kind']): Record<string, number> {
  const result: Record<string, number> = {};
  for (const t of totals) if (t.kind === kind) result[t.key] = (result[t.key] ?? 0) + t.count;
  return result;
}

export default function SpamReviewPage() {
  const { data: session } = useSession();
  const token = (session?.user as any)?.accessToken;
  const [items, setItems] = useState<Item[]>([]);
  const [totals, setTotals] = useState<Total[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/spam', { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setItems(data.items);
      setTotals(data.totals);
    } catch {
      toastError('Failed to load submissions');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { void load(); }, [load]);

  const review = async (item: Item, method: 'POST' | 'DELETE') => {
    setBusy(item.id);
    try {
      const res = await fetch(`/api/admin/spam/${item.id}`, { method, headers: { Authorization: `Bearer ${token}` } });
      if (res.status === 409) {
        toastError('This time has passed or the booking was cancelled. Contact the visitor directly, then delete the entry.');
      } else if (!res.ok && res.status !== 404) {
        throw new Error();
      } else {
        toastSuccess(method === 'POST' ? 'Released and sent' : 'Deleted');
      }
      await load();
    } catch {
      toastError('That did not work. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const outcomes = sum(totals, 'outcome');
  const reasons = Object.entries(sum(totals, 'reason')).sort((a, b) => b[1] - a[1]);

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-[#111]">Spam review</h1>
      <p className="mt-1 max-w-2xl text-sm text-[#6b7280]">
        These submissions looked suspicious, so nobody has been emailed yet. Release the genuine ones and they are sent
        as usual. Anything left here is deleted after 30 days.
      </p>

      <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {OUTCOMES.map((key) => (
          <div key={key} className="rounded-xl border border-[#eee] px-4 py-3">
            <dt className="text-xs capitalize text-[#6b7280]">{key}</dt>
            <dd className="m-0 text-xl font-semibold tabular-nums text-[#111]">{outcomes[key] ?? 0}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-[#6b7280]">
        Last 30 days{reasons.length > 0 && <> · {reasons.map(([key, count]) => `${readable(key)} ${count}`).join(' · ')}</>}
      </p>

      <div className="mt-8 flex flex-col gap-4">
        {loading && <p className="text-sm text-[#6b7280]">Loading…</p>}
        {!loading && items.length === 0 && <p className="text-sm text-[#6b7280]">Nothing to review.</p>}
        {items.map((item) => (
          <article key={item.id} className="rounded-xl border border-[#e6e6e6] p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="m-0 text-sm font-semibold capitalize text-[#111]">
                  {item.form} <span className="font-normal text-[#6b7280]">· {new Date(item.createdAt).toLocaleString()}</span>
                </p>
                <p className="m-0 mt-0.5 text-xs text-[#6b7280]">Score {item.score}: {item.reasons.map(readable).join(', ')}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" disabled={busy !== null} onClick={() => review(item, 'POST')}
                  className="rounded-full bg-[#111] px-4 py-2 text-[13px] font-medium text-white hover:opacity-90 disabled:opacity-40">
                  Not spam, send it
                </button>
                <button type="button" disabled={busy !== null} onClick={() => review(item, 'DELETE')}
                  className="rounded-full border border-[#d0d7de] px-4 py-2 text-[13px] font-medium text-[#cf222e] hover:bg-[#f6f8fa] disabled:opacity-40">
                  Delete
                </button>
              </div>
            </div>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              {Object.entries({ ...item.fields, attachment: item.attachment ?? undefined }).filter(([, value]) => value).map(([key, value]) => (
                <div key={key} className="contents">
                  <dt className="capitalize text-[#6b7280]">{key}</dt>
                  <dd className="m-0 min-w-0 whitespace-pre-wrap break-words text-[#111]">
                    {key === 'time' ? new Date(value!).toLocaleString() : value}
                  </dd>
                </div>
              ))}
            </dl>
          </article>
        ))}
      </div>
    </div>
  );
}
