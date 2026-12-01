'use client';

import { useActionState, useState, type ReactNode } from 'react';
import { updateCalendarAction, type SettingsState } from '@/app/dashboard/actions';

/**
 * The Settings card's form: saves in place and says so on its own button,
 * rather than sending the Curator back to the list. The button wakes up on the
 * first edit and goes back to sleep once that edit is saved; "Saved" holds
 * until the next edit, so it never claims to cover a change made after it.
 */
export function SettingsForm({ className, children }: { className: string; children: ReactNode }) {
  const [state, act, pending] = useActionState<SettingsState, FormData>(updateCalendarAction, { saves: 0 });
  const [dirty, setDirty] = useState(false);
  const saved = !pending && !dirty && state.saves > 0;

  return (
    <form
      action={(formData) => {
        setDirty(false);
        act(formData);
      }}
      onChange={() => setDirty(true)}
      className={className}
    >
      {children}
      <button
        type="submit"
        disabled={!dirty || pending}
        // "Saved" is disabled too, but stays solid: it is news, not an unusable button.
        className={`self-start rounded-full bg-zinc-900 px-5 py-2.5 text-sm font-medium text-zinc-50 hover:opacity-90 ${
          saved ? '' : 'disabled:opacity-40 disabled:hover:opacity-40'
        }`}
      >
        {pending ? 'Saving…' : saved ? '✓ Saved!' : 'Save changes'}
      </button>
    </form>
  );
}
