'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AvailabilityResponse } from '@/lib/booking/shared';

export type AvailabilityState =
  | { status: 'idle' | 'loading' | 'error' }
  | { status: 'ready'; data: AvailabilityResponse };

/** Loads free slots once `enabled` turns true; `reload` refetches (e.g. after a slot was taken). */
export function useAvailability(enabled: boolean) {
  const [state, setState] = useState<AvailabilityState>({ status: 'idle' });
  const requestRef = useRef(0);

  const reload = useCallback(async () => {
    const request = ++requestRef.current;
    setState({ status: 'loading' });
    try {
      const res = await fetch('/api/booking/availability', { cache: 'no-store' });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as AvailabilityResponse;
      if (request === requestRef.current) setState({ status: 'ready', data });
    } catch {
      if (request === requestRef.current) setState({ status: 'error' });
    }
  }, []);

  const started = useRef(false);
  useEffect(() => {
    if (enabled && !started.current) {
      started.current = true;
      void reload();
    }
  }, [enabled, reload]);

  return { state, reload };
}
