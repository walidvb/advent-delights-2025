import { getCloudflareContext } from '@opennextjs/cloudflare';
import {
  claimableDays,
  compactionMoves,
  daysInCalendar,
  movableDays,
  moveWithShift,
  hasChoosableStart,
  startChangeMoves,
  type StartMode,
} from '@/app/advent/reveal';
import { purgeCalendarPayload } from './calendar-payload';
import { coverPath } from './covers';
import { getOwnedCalendar } from './calendars';
import { editPath } from './submissions';

/**
 * The Curator's view of their own Calendar: how full it is, who has claimed
 * which Day, and nothing whatsoever about what those people submitted. (A
 * Self-filled Calendar is the exception, read through `getDayToFill`.)
 *
 * **`getClaims` never touches `tracks`.** That is the whole ticket: a leak here
 * renders as a perfectly working page, so the only defence is that the query
 * behind the dashboard cannot return Track content at all. `revealDay` is the
 * one function in this module that reads a Track, it is called from one place,
 * and that place is reached only by a Curator who clicked past a warning.
 *
 * Ownership is a property of this module, not of the pages: every entry point
 * takes a `curatorId` and starts by asking `getOwnedCalendar`, so a Calendar
 * that is not yours is indistinguishable from one that does not exist — unless
 * you are an Admin, who `getOwnedCalendar` lets into every Calendar.
 */

/** One Day of the Curator's grid. No Track content, by construction. */
export type CuratedDay = {
  day: number;
  claimedBy: string | null;
  claimable: boolean;
  /** The Curator may move a Submission to or from it: see `movableDays`. */
  movable: boolean;
};

/**
 * The claim state of a whole Calendar: the grid, how many Days are in, and who
 * has joined.
 */
export type CalendarClaims = {
  days: CuratedDay[];
  claimedCount: number;
  /**
   * Everyone who has claimed a Day, once each, most recently submitted first —
   * never Day order, which would say which Day is whose. Who joined is what a
   * Curator needs to know who to remind; the Day assigned to each is the part
   * kept hidden.
   */
  participants: string[];
  /** How many claimed Days `compactDays` would pull up into free ones. */
  movableCount: number;
};

/** What is behind one door. Only ever built by `revealDay`. */
export type RevealedTrack = {
  variant: string;
  label: string;
  url: string;
  title: string;
  artist: string;
  description: string;
  buyLink: string;
  cover: string;
};

export type RevealedDay = {
  link: string;
  tracks: RevealedTrack[];
  /**
   * The Submission's own edit form. Handed out only here, past the spoil: the
   * form shows every Track, so it is as much a spoiler as this.
   */
  editPath: string;
};

async function db() {
  const { env } = await getCloudflareContext({ async: true });
  return env.DB;
}

/**
 * Which Days are claimed, by whom, and which are still up for grabs. Null when
 * the Calendar is not this Curator's.
 *
 * Day and credited name only. Adding a `tracks` column or a join to this query
 * is exactly the spoiler this module exists to prevent.
 */
export async function getClaims(
  calendarId: string,
  curatorId: string,
): Promise<CalendarClaims | null> {
  const calendar = await getOwnedCalendar(calendarId, curatorId);
  if (!calendar) return null;

  const { results } = await (await db())
    .prepare(
      'select day, credited_to from submissions where calendar_id = ?1 order by created_at desc',
    )
    .bind(calendarId)
    .all<{ day: number; credited_to: string }>();

  const claimedBy = new Map(results.map((row) => [row.day, row.credited_to]));
  const claimable = new Set(claimableDays(calendar, new Date()));
  const movable = new Set(movableDays(calendar, new Date()));

  return {
    claimedCount: claimedBy.size,
    // Newest first already; a Set keeps each name at its latest Submission.
    participants: [...new Set(results.map((row) => row.credited_to))],
    movableCount: compactionMoves([...claimedBy.keys()], [...claimable], calendar)
      .length,
    days: Array.from({ length: daysInCalendar(calendar) }, (_, i) => ({
      day: i + 1,
      claimedBy: claimedBy.get(i + 1) ?? null,
      claimable: claimable.has(i + 1),
      movable: movable.has(i + 1),
    })),
  };
}

/** Who claimed one Day, without saying what they put there. Null if nobody did. */
export async function getClaim(
  calendarId: string,
  curatorId: string,
  day: number,
): Promise<{ claimedBy: string } | null> {
  if (!(await getOwnedCalendar(calendarId, curatorId))) return null;
  const row = await (await db())
    .prepare('select credited_to from submissions where calendar_id = ?1 and day = ?2')
    .bind(calendarId, day)
    .first<{ credited_to: string }>();
  return row ? { claimedBy: row.credited_to } : null;
}

/**
 * Spoils one Day, deliberately. The only read in this module that reaches
 * `tracks`, and it is scoped to the single Day asked for — revealing Day 7
 * tells the Curator nothing at all about Day 8.
 *
 * One click, immediate, no separate confirmation step — the click that reaches
 * this function is the whole of the "are you sure". Nothing about having
 * looked is written down anywhere: this is a Curator overriding their own
 * blindness for a moment, not a fact about the Day worth remembering.
 */
export async function revealDay(
  calendarId: string,
  curatorId: string,
  day: number,
): Promise<RevealedDay | null> {
  if (!(await getOwnedCalendar(calendarId, curatorId))) return null;

  const { results } = await (await db())
    .prepare(
      `select s.link, s.edit_token, v.variant, v.label, t.url, t.title, t.artist, t.description,
              t.buy_link, t.cover_key, t.cover_url
         from submissions s
         join calendar_variants v on v.calendar_id = s.calendar_id
         left join tracks t on t.submission_id = s.id and t.variant = v.variant
        where s.calendar_id = ?1 and s.day = ?2
        order by v.position`,
    )
    .bind(calendarId, day)
    .all<{
      link: string;
      edit_token: string;
      variant: string;
      label: string;
      url: string | null;
      title: string | null;
      artist: string | null;
      description: string | null;
      buy_link: string | null;
      cover_key: string | null;
      cover_url: string | null;
    }>();

  if (results.length === 0) return null;

  return {
    link: results[0].link,
    editPath: editPath(results[0].edit_token),
    tracks: results.map((row) => ({
      variant: row.variant,
      label: row.label,
      url: row.url ?? '',
      title: row.title ?? '',
      artist: row.artist ?? '',
      description: row.description ?? '',
      buyLink: row.buy_link ?? '',
      // No placeholder: the Curator is here to see what is actually stored.
      cover: row.cover_key ? coverPath(row.cover_key) : (row.cover_url ?? ''),
    })),
  };
}

/**
 * Removes the Submission on one Day, content unseen. The Day goes back to being
 * empty, and so becomes claimable again under the usual rule — `claimableDays`
 * still refuses a Day that has revealed, so this cannot reopen a door people
 * have already looked behind.
 *
 * False when the Calendar is not theirs or the Day was already empty.
 */
export async function deleteSubmission(
  calendarId: string,
  curatorId: string,
  day: number,
): Promise<boolean> {
  const calendar = await getOwnedCalendar(calendarId, curatorId);
  if (!calendar) return false;

  const database = await db();
  const submission = await database
    .prepare('select id from submissions where calendar_id = ?1 and day = ?2')
    .bind(calendarId, day)
    .first<{ id: string }>();
  if (!submission) return false;

  // Tracks first: they reference the Submission.
  await database.batch([
    database.prepare('delete from tracks where submission_id = ?1').bind(submission.id),
    database.prepare('delete from submissions where id = ?1').bind(submission.id),
  ]);

  // The Calendar has been written to, so the viewer's cached payload is stale.
  await purgeCalendarPayload(calendar.slug);
  return true;
}

/**
 * Pulls claimed Days up into the free ones before them, so every free Day ends
 * up at the end of the Calendar — where the Curator has the most time left to
 * find somebody for it. See `compactionMoves` for which Day goes where; the
 * last two Days never move, and neither does a Day that has revealed.
 *
 * Nobody is told. A Contributor is never shown their Day, so a Submission
 * changing Day before it reveals changes nothing they could have seen.
 *
 * Returns how many Submissions moved, or null when the Calendar is not theirs.
 * A Contributor claiming one of the target Days mid-move fails the whole batch
 * on the unique index, leaving everything where it was.
 */
export async function compactDays(calendarId: string, curatorId: string): Promise<number | null> {
  const calendar = await getOwnedCalendar(calendarId, curatorId);
  if (!calendar) return null;

  const database = await db();
  const { results } = await database
    .prepare('select day from submissions where calendar_id = ?1')
    .bind(calendarId)
    .all<{ day: number }>();
  const moves = compactionMoves(
    results.map((row) => row.day),
    claimableDays(calendar, new Date()),
    calendar,
  );
  if (moves.length === 0) return 0;

  // In order: each move's target is free when it runs, so the unique index on
  // (calendar_id, day) holds at every step of the transaction.
  await database.batch(
    moves.map(({ from, to }) =>
      database
        .prepare('update submissions set day = ?3 where calendar_id = ?1 and day = ?2')
        .bind(calendarId, from, to),
    ),
  );

  await purgeCalendarPayload(calendar.slug);
  return moves.length;
}

export type MoveResult = 'moved' | 'not-found' | 'not-allowed' | 'conflict';

/**
 * Moves the Submission on Day `from` to Day `to`. Whoever already held `to` is
 * shifted to the closest Day still available — see `moveWithShift`. Both Days
 * must be today's or later (`movableDays`).
 *
 * Nobody is told, for the same reason as `compactDays`: a Contributor never
 * sees their Day, so a move before it reveals changes nothing they could see.
 *
 * The displaced Submission is parked on a negative Day for the length of the
 * transaction, so the unique index on (calendar_id, day) holds at every step
 * even when the two simply swap. A Contributor claiming the shift target
 * mid-move fails the whole batch, leaving everything where it was.
 */
export async function moveSubmission(
  calendarId: string,
  curatorId: string,
  from: number,
  to: number,
): Promise<MoveResult> {
  const calendar = await getOwnedCalendar(calendarId, curatorId);
  if (!calendar) return 'not-found';

  const database = await db();
  const { results } = await database
    .prepare('select day from submissions where calendar_id = ?1')
    .bind(calendarId)
    .all<{ day: number }>();
  const moves = moveWithShift(
    results.map((row) => row.day),
    movableDays(calendar, new Date()),
    from,
    to,
  );
  if (!moves) return 'not-allowed';
  if (moves.length === 0) return 'moved';

  const setDay = (current: number, next: number) =>
    database
      .prepare('update submissions set day = ?3 where calendar_id = ?1 and day = ?2')
      .bind(calendarId, current, next);
  const [, shifted] = moves;
  try {
    await database.batch(
      shifted
        ? [setDay(to, -to), setDay(from, to), setDay(-to, shifted.to)]
        : [setDay(from, to)],
    );
  } catch {
    return 'conflict';
  }

  await purgeCalendarPayload(calendar.slug);
  return 'moved';
}

export type StartChangeResult = 'changed' | 'not-found' | 'revealed' | 'conflict';

/**
 * Changes where a Calendar's Days start — Advent Sunday or the 1st of December
 * — keeping every Submission on the date it reveals on: each is renumbered,
 * and one whose date the new start leaves out goes to the closest Day still
 * free (see `startChangeMoves`). Nobody is told, as with `compactDays`.
 *
 * Refused once a claimed Day has revealed: what people have opened stays as
 * they opened it. Calendars from before 2026 have no choice of start, and are
 * refused as not found.
 *
 * Every Submission is parked on its negative Day first, then put on its new
 * one, so the unique index on (calendar_id, day) holds at every step. A
 * Contributor claiming a Day mid-change fails the whole batch.
 */
export async function changeStartMode(
  calendarId: string,
  curatorId: string,
  startMode: StartMode,
): Promise<StartChangeResult> {
  const calendar = await getOwnedCalendar(calendarId, curatorId);
  if (!calendar || !hasChoosableStart(calendar)) return 'not-found';
  if (calendar.start_mode === startMode) return 'changed';

  const database = await db();
  const { results } = await database
    .prepare('select day from submissions where calendar_id = ?1')
    .bind(calendarId)
    .all<{ day: number }>();
  const moves = startChangeMoves(
    results.map((row) => row.day),
    calendar,
    { year: calendar.year, start_mode: startMode },
    new Date(),
  );
  if (!moves) return 'revealed';

  const setDay = (current: number, next: number) =>
    database
      .prepare('update submissions set day = ?3 where calendar_id = ?1 and day = ?2')
      .bind(calendarId, current, next);
  try {
    await database.batch([
      ...moves.map(({ from }) => setDay(from, -from)),
      ...moves.map(({ from, to }) => setDay(-from, to)),
      database
        .prepare('update calendars set start_mode = ?2 where id = ?1')
        .bind(calendarId, startMode),
    ]);
  } catch {
    return 'conflict';
  }

  await purgeCalendarPayload(calendar.slug);
  return 'changed';
}
