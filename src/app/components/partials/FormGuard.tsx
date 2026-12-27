'use client';

import { useCallback, useEffect, useRef } from 'react';
import { HONEYPOT_FIELD } from '@/lib/spam/shared';

/** Adds the invisible spam checks to a form: render <HoneypotField> inside it and send guardFields() along. */
export function useFormGuard() {
  const trapRef = useRef<HTMLInputElement>(null);
  const shownAt = useRef(0);

  useEffect(() => { shownAt.current = Date.now(); }, []);

  const guardFields = useCallback(() => ({
    [HONEYPOT_FIELD]: trapRef.current?.value ?? '',
    elapsedMs: Date.now() - shownAt.current,
  }), []);

  return { trapRef, guardFields };
}

/**
 * A text field only bots fill in. Off screen rather than display:none, which bots look for; hidden
 * from screen readers and the tab order; and marked so browsers and password managers leave it alone.
 */
export function HoneypotField({ inputRef }: { inputRef: React.Ref<HTMLInputElement> }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden">
      <label>
        Leave this field empty
        <input
          ref={inputRef}
          type="text"
          name={HONEYPOT_FIELD}
          defaultValue=""
          tabIndex={-1}
          autoComplete="off"
          data-1p-ignore=""
          data-lpignore="true"
          data-bwignore="true"
          data-form-type="other"
        />
      </label>
    </div>
  );
}
