'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { getCurator, setPassword } from '@/lib/auth';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import {
  createCalendar,
  getOwnedCalendar,
  setOwnSelfFilled,
  updateCalendar,
  type ChosenSlug,
} from '@/lib/calendars';
import { COVER_TYPES, coverProblem } from '@/lib/covers';
import {
  changeStartMode,
  compactDays,
  deleteSubmission,
  moveSubmission,
  type MoveResult,
} from '@/lib/curation';
import { daysInCalendar, START_MODES, type StartMode } from '@/app/advent/reveal';
import { resolveTracks } from '@/lib/media';
import { draftProblem, fillDay, getDayToFill, readDraft, type SubmissionDraft } from '@/lib/submissions';

export async function createCalendarAction(formData: FormData) {
  const curator = await getCurator();
  if (!curator) redirect('/sign-in');

  const result = await createCalendar(
    curator.id,
    String(formData.get('name') ?? ''),
    String(formData.get('description') ?? ''),
    formData.get('tracksPerDay') === 'one' ? 'one' : 'two',
    formData.get('fill') === 'self',
  );

  redirect(result === 'name' ? '/dashboard/new?error=name' : dashboardWithSlugNotice(result));
}

/**
 * A taken Slug is never a rejection, but the Curator is told they were given a
 * variation rather than left to spot the number on the end for themselves.
 */
function dashboardWithSlugNotice(chosen: ChosenSlug) {
  return chosen.taken ? `/dashboard?taken=${encodeURIComponent(chosen.slug)}` : '/dashboard';
}

/** How many times Settings has been saved on this page — the button's cue to say so. */
export type SettingsState = { saves: number };

/**
 * Saves Settings and stays on the page: the button says it saved rather than
 * the page navigating away. Ownership is checked inside `updateCalendar`, which
 * writes nothing for a Calendar belonging to somebody else — a forged id in
 * this form gets the same answer as a mistyped one.
 */
export async function updateCalendarAction(state: SettingsState, formData: FormData): Promise<SettingsState> {
  const curator = await getCurator();
  if (!curator) redirect('/sign-in');

  const id = String(formData.get('id') ?? '');
  await updateCalendar(id, curator.id, {
    name: String(formData.get('name') ?? ''),
    description: String(formData.get('description') ?? ''),
    isPublic: formData.get('is_public') === 'on',
    logoKey: String(formData.get('logo_key') ?? ''),
  });

  revalidatePath(`/dashboard/calendar/${id}`);
  return { saves: state.saves + 1 };
}

/**
 * Switches who fills the Calendar, staying on the page: the switch slides its
 * own content in and out. Ownership is checked inside `setOwnSelfFilled`.
 */
export async function setSelfFilledAction(calendarId: string, selfFilled: boolean) {
  const curator = await getCurator();
  if (!curator) redirect('/sign-in');
  await setOwnSelfFilled(calendarId, curator.id, selfFilled);
  revalidatePath(`/dashboard/calendar/${calendarId}`);
}

/**
 * Stores a Calendar's logo and answers with its object key, which the Settings
 * form carries as a hidden field until it is saved — the same shape as a
 * Contributor's cover upload, and checked the same way: the browser has
 * already shrunk it, the Worker only re-checks type and size. The caller must
 * own the Calendar (or be an Admin), or this would fill the bucket for anyone.
 */
export async function uploadLogoAction(
  formData: FormData,
): Promise<{ key: string } | { error: string }> {
  const curator = await getCurator();
  if (!curator) return { error: 'You are signed out. Sign in again and retry.' };
  if (!(await getOwnedCalendar(String(formData.get('id') ?? ''), curator.id))) {
    return { error: 'This calendar is not yours to change.' };
  }

  const file = formData.get('logo');
  if (!(file instanceof File)) return { error: 'No image arrived. Try choosing it again.' };
  const problem = coverProblem(file);
  if (problem) return { error: problem.replace('as a cover', 'as a logo') };

  const key = `logos/${crypto.randomUUID().replaceAll('-', '')}.${COVER_TYPES[file.type]}`;
  const { env } = await getCloudflareContext({ async: true });
  await env.BUCKET.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
  // ponytail: a replaced logo stays in the bucket, as covers do — see `uploadCoverAction`.
  return { key };
}

/**
 * Removes the Submission on one Day, unseen. Ownership is checked inside
 * `deleteSubmission`, so a forged id in this form deletes nothing and gets the
 * same answer as a mistyped one.
 */
export async function deleteSubmissionAction(formData: FormData) {
  const curator = await getCurator();
  if (!curator) redirect('/sign-in');

  const id = String(formData.get('id') ?? '');
  await deleteSubmission(id, curator.id, Number(formData.get('day')));

  redirect(`/dashboard/calendar/${id}`);
}

/**
 * Pulls claimed Days up into the free ones, leaving the free Days at the end.
 * Sent from the dashboard list and from a Calendar's own page, and goes back to
 * whichever one it came from. Ownership is checked inside `compactDays`.
 */
export async function compactDaysAction(formData: FormData) {
  const curator = await getCurator();
  if (!curator) redirect('/sign-in');

  const id = String(formData.get('id') ?? '');
  const moved = await compactDays(id, curator.id).catch(() => 'failed' as const);

  const back = formData.get('from') === 'list' ? '/dashboard' : `/dashboard/calendar/${id}`;
  redirect(`${back}?compacted=${moved ?? 0}`);
}

/**
 * Moves one Day's Submission onto another, shifting whoever was there to the
 * closest Day still available. Called from the grid's drag and drop, which
 * refreshes the page itself. Ownership is checked inside `moveSubmission`.
 */
export async function moveSubmissionAction(
  calendarId: string,
  from: number,
  to: number,
): Promise<MoveResult> {
  const curator = await getCurator();
  if (!curator) redirect('/sign-in');
  if (!Number.isInteger(from) || !Number.isInteger(to)) return 'not-allowed';
  return moveSubmission(calendarId, curator.id, from, to);
}

/**
 * Changes where a Calendar's Days start, from the Curator's settings or the
 * Admin list, and goes back to whichever one it came from with the outcome.
 * Ownership — an Admin's included — is checked inside `changeStartMode`.
 */
export async function setStartModeAction(calendarId: string, startMode: StartMode, from: 'admin' | 'calendar') {
  const curator = await getCurator();
  if (!curator) redirect('/sign-in');
  const result =
    startMode in START_MODES ? await changeStartMode(calendarId, curator.id, startMode) : 'not-found';
  const back = from === 'admin' ? '/admin' : `/dashboard/calendar/${calendarId}`;
  redirect(`${back}?start=${result}`);
}

export async function setPasswordAction(formData: FormData) {
  const curator = await getCurator();
  if (!curator) redirect('/sign-in');

  const result = await setPassword(curator.id, String(formData.get('password') ?? ''));
  redirect(`/dashboard?passwordSet=${result}`);
}

/** What the fill form knows after a refused save: the keep-what-you-typed shape. */
export type FillState = { attempt: number; error?: string; draft?: SubmissionDraft };

/**
 * Saves one Day of a self-filled Calendar, then goes wherever the button that
 * was pressed said: back to the grid, or straight on to the Day named in its
 * value — the following one.
 *
 * Ownership and the self-filled flag are both checked inside `fillDay`, so a
 * forged id or a Calendar that is not self-filled writes nothing.
 */
export async function fillDayAction(previous: FillState, formData: FormData): Promise<FillState> {
  const curator = await getCurator();
  if (!curator) redirect('/sign-in');

  const attempt = previous.attempt + 1;
  const id = String(formData.get('id') ?? '');
  const day = Number(formData.get('day'));

  const target = await getDayToFill(id, curator.id, day);
  if (!target) return { attempt, error: 'This Calendar is not one you fill yourself.' };

  // The form carries Tracks only; who is credited comes from the Day itself.
  const draft = {
    ...readDraft(formData, target.variants),
    creditedTo: target.draft.creditedTo,
    link: target.draft.link,
    instagram: target.draft.instagram,
    email: target.draft.email,
  };
  const problem =
    draftProblem(draft, target.variants) ?? (await resolveTracks(draft.tracks, target.variants));
  if (problem) return { attempt, error: problem, draft };

  const result = await fillDay(id, curator.id, day, draft);
  if (result === 'archived') {
    return { attempt, error: 'This Calendar has finished — an Archive can no longer be changed.', draft };
  }
  if (result === 'not-found') return { attempt, error: 'This Calendar is not one you fill yourself.' };

  const next = Number(formData.get('next'));
  redirect(
    Number.isInteger(next) && next >= 1 && next <= daysInCalendar(target.span)
      ? `/dashboard/calendar/${id}/day/${next}`
      : `/dashboard/calendar/${id}`,
  );
}
