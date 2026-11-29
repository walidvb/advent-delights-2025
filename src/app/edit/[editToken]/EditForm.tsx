'use client';

import { useActionState, useEffect, useState } from 'react';
import { SubmissionFields, button, keptKeyFor } from '@/app/submit/SubmissionFields';
import { saveSubmissionAction, type EditState } from '@/app/submit/actions';
import { isStaleAction, keepAndReload, takeKept } from '@/lib/stale-deploy';
import type { SubmissionDraft, Variant } from '@/lib/submissions';

/**
 * Editing one Submission. Same fields as claiming it, minus the Day: the Day
 * was claimed once and changing it would be a second claim rather than an edit.
 *
 * A save that is refused keeps what was typed, exactly as a lost race does —
 * and so does a save from a tab older than the last deploy (`stale-deploy.ts`).
 */
export function EditForm({
  editToken,
  variants,
  draft,
}: {
  editToken: string;
  variants: Variant[];
  draft: SubmissionDraft;
}) {
  const keptKey = keptKeyFor({ edit_token: editToken });
  const [state, act, pending] = useActionState<EditState, FormData>(
    async (previous, formData) => {
      try {
        return await saveSubmissionAction(previous, formData);
      } catch (error) {
        if (isStaleAction(error)) return keepAndReload(formData, keptKey);
        throw error;
      }
    },
    { attempt: 0 },
  );
  /** What was typed before a stale-deploy reload, if this load is one. */
  const [kept, setKept] = useState<SubmissionDraft | null>(null);

  useEffect(() => {
    setKept(takeKept(keptKey, variants));
  }, [keptKey, variants]);

  return (
    // Remounted when kept answers arrive, since the fields only read their draft once.
    <form key={`${state.attempt}${kept ? '.kept' : ''}`} action={act} className="flex flex-col gap-3">
      <input type="hidden" name="edit_token" value={editToken} />

      {state.error && (
        <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      )}
      {state.saved && (
        <p role="status" className="rounded-md border border-border px-3 py-2 text-sm">
          Saved. Your Day on the Calendar has changed already.
        </p>
      )}

      <SubmissionFields
        variants={variants}
        draft={state.draft ?? kept ?? draft}
        auth={{ edit_token: editToken }}
      />

      <button type="submit" disabled={pending} className={`${button} self-start`}>
        {pending ? 'Saving…' : 'Save changes'}
      </button>
    </form>
  );
}
