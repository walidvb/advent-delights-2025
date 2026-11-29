'use client';

import { unstable_isUnrecognizedActionError } from 'next/navigation';
import { readDraft } from './draft';
import type { SubmissionDraft, Variant } from './submissions';

/**
 * Surviving a deploy with the form open.
 *
 * Every deploy renames the server actions, so a tab loaded before one calls
 * names the new Worker has never heard of. Next answers 404 and throws
 * `UnrecognizedActionError`, which used to take the whole page down with
 * "Application error" and everything typed went with it.
 *
 * The page itself is fine once reloaded. So when an action turns out to be
 * stale, the form's answers are kept back in sessionStorage, the page reloads
 * into the current build, and the form starts from what was kept — the
 * Contributor presses the button again, and nothing is retyped.
 *
 * An uploaded cover survives too: what the form holds is the object key of an
 * image already in the bucket, not the image.
 *
 * ponytail: if the reload itself lands on another stale build (two deploys a
 * second apart) the next press does this again. No loop: it only ever happens
 * on a press.
 */

export const isStaleAction = unstable_isUnrecognizedActionError;

const storageKey = (formKey: string) => `advent.kept.${formKey}`;

/**
 * Keeps the form's answers and reloads. The promise never settles, so whatever
 * awaits it — a pending "Sealing…" button — stays as it is until the page goes.
 */
export function keepAndReload(
  answers: FormData | HTMLFormElement | null | undefined,
  formKey: string,
): Promise<never> {
  if (answers) {
    try {
      const formData = answers instanceof FormData ? answers : new FormData(answers);
      const entries = [...formData].filter(([, value]) => typeof value === 'string');
      sessionStorage.setItem(storageKey(formKey), JSON.stringify(entries));
    } catch {
      // Storage refused: the reload still fixes the form, only the typing is lost.
    }
  }
  window.location.reload();
  return new Promise(() => {});
}

/** The answers kept back before a reload, once: reading them forgets them. */
export function takeKept(formKey: string, variants: Variant[]): SubmissionDraft | null {
  try {
    const raw = sessionStorage.getItem(storageKey(formKey));
    if (!raw) return null;
    sessionStorage.removeItem(storageKey(formKey));
    const formData = new FormData();
    for (const [name, value] of JSON.parse(raw) as [string, string][]) formData.append(name, value);
    return readDraft(formData, variants);
  } catch {
    return null;
  }
}
