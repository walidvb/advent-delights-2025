/**
 * Reveal rules: which of a Calendar's Days have revealed, and which may still
 * be claimed.
 *
 * Reveal is an honour system judged against the viewer's own device, so these
 * are plain functions of a Calendar's span and a moment — no clock read, no
 * timezone handling, no year written in. Callers pass `new Date()`.
 */

/**
 * Where a Calendar starts: on Advent Sunday — the fourth Sunday before
 * Christmas — or on the 1st of December. Either way it ends on the 24th.
 */
export type StartMode = 'advent' | 'december';

export const START_MODES: Record<StartMode, string> = {
  advent: 'Advent Sunday',
  december: 'December 1st',
};

/** What decides a Calendar's dates: its year and where it starts. */
export type Span = { year: number; start_mode: StartMode };

/**
 * The first year whose Calendars end on the 24th and may start on Advent
 * Sunday. Earlier Calendars kept their twenty-five Days in December, whatever
 * their start, and an Archive keeps the dates it opened on.
 */
const CHOOSABLE_FROM = 2026;

const NOVEMBER = 10;
const DECEMBER = 11;

/** Whether this Calendar's start can be chosen at all. */
export function hasChoosableStart(span: Span): boolean {
  return span.year >= CHOOSABLE_FROM;
}

/** The fourth Sunday before Christmas: the Sunday on or before the 24th, three weeks back. */
function adventSunday(year: number): Date {
  const eve = new Date(year, DECEMBER, 24);
  return addDays(eve, -eve.getDay() - 21);
}

/** When a Calendar's Day 1 reveals, and how many Days it has. */
function season(span: Span): { first: Date; days: number } {
  if (!hasChoosableStart(span)) return { first: new Date(span.year, DECEMBER, 1), days: 25 };
  const first =
    span.start_mode === 'december' ? new Date(span.year, DECEMBER, 1) : adventSunday(span.year);
  return { first, days: daysBetween(first, new Date(span.year, DECEMBER, 24)) + 1 };
}

/** Local midnight `days` dates after `date`'s own. */
function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Whole dates from `from` to `to`, both read as local dates. */
function daysBetween(from: Date, to: Date): number {
  // Rounded: a daylight-saving change makes a local day 23 or 25 hours long.
  return Math.round((addDays(to, 0).getTime() - addDays(from, 0).getTime()) / MS_PER_DAY);
}

/**
 * How many Days a Calendar has: from its first date to the 24th of December —
 * twenty-four from the 1st, twenty-two to twenty-eight from Advent Sunday,
 * which moves. Twenty-five, all in December, before 2026.
 */
export function daysInCalendar(span: Span): number {
  return season(span).days;
}

/** The most Days any Calendar can have: Advent Sunday on the 27th of November. */
export const MAX_DAYS_IN_CALENDAR = 28;

/** The calendar date Day `day` reveals on. */
export function dayDate(span: Span, day: number): Date {
  return addDays(season(span).first, day - 1);
}

/** "November 29", "December 24": the date a Day reveals on, for display. */
export function dayDateLabel(span: Span, day: number): string {
  const date = dayDate(span, day);
  return `${date.getMonth() === NOVEMBER ? 'November' : 'December'} ${date.getDate()}`;
}

/** Weeks run Monday to Sunday, so Day 1 sits under its own weekday. */
export function gridOffset(span: Span): number {
  return (season(span).first.getDay() + 6) % 7;
}

/**
 * How many of a Calendar's Days have revealed at `now`: none before Day 1's
 * date, one more per elapsed date, all of them once the last one is past. Days
 * are numbered from 1, so the count is also the highest Day that has revealed.
 */
export function revealedDayCount(span: Span, now: Date): number {
  const { first, days } = season(span);
  return Math.max(0, Math.min(days, daysBetween(first, now) + 1));
}

/**
 * The Days a Contributor may still claim: only the ones that have not revealed.
 * A Day nobody claimed before it revealed stays empty for good.
 */
export function claimableDays(span: Span, now: Date): number[] {
  const revealed = revealedDayCount(span, now);
  return Array.from(
    { length: daysInCalendar(span) - revealed },
    (_, i) => revealed + 1 + i
  );
}

/**
 * The Days a Curator may still move a Submission to or from: every Day that has
 * not revealed, and today's Day as well — the Curator can still put something
 * behind the door that opened this morning, or take it back out. Days before
 * today stay as they opened. None once the Calendar is an Archive.
 */
export function movableDays(span: Span, now: Date): number[] {
  if (isArchived(span, now)) return [];
  const first = Math.max(1, revealedDayCount(span, now));
  return Array.from({ length: daysInCalendar(span) - first + 1 }, (_, i) => first + i);
}

/**
 * Whether a Calendar has become an Archive: its last Day's date is over, so every Day is
 * open, nothing more can be added, and nothing already there can be changed.
 *
 * Deliberately a day later than the point where `claimableDays` runs out. That
 * one is about claiming, and a Day cannot be claimed once it has opened; this
 * one is about the Calendar being finished. On the last date itself the last Day is
 * still opening, and a Contributor should still be able to fix a broken link in
 * it.
 */
export function isArchived(span: Span, now: Date): boolean {
  return now >= dayDate(span, daysInCalendar(span) + 1);
}

/** How long before Day 1 a Calendar stops dealing Days at random. */
const EARLIEST_FILL_DAYS_BEFORE = 5;

/**
 * Whether a new Submission takes the earliest free Day instead of a random one:
 * from five days before Day 1's date onwards. That close to
 * the first door, a random deal could leave Day 1 empty while Day 20 fills; the
 * earliest one keeps the gaps at the end, where the Curator still has time.
 */
export function fillsEarliest(span: Span, now: Date): boolean {
  return now >= addDays(season(span).first, -EARLIEST_FILL_DAYS_BEFORE);
}

/** One Submission going from one Day to another. */
export type DayMove = { from: number; to: number };

/** Days a compaction never moves: the last two doors are the Curator's to keep. */
function frozenDays(span: Span): number[] {
  const last = daysInCalendar(span);
  return [last - 1, last];
}

/**
 * The moves that pull claimed Days up into the free ones before them, so the
 * free Days end up at the end of the Calendar. The latest claimed Day goes to
 * the earliest free one, then the next latest to the next earliest, until no
 * claimed Day sits after a free one.
 *
 * Only Days still claimable count, as source or target: a Day that has
 * revealed stays as it opened. Frozen Days are never moved.
 */
export function compactionMoves(
  claimed: number[],
  claimable: number[],
  span: Span,
): DayMove[] {
  const frozen = frozenDays(span);
  const taken = new Set(claimed);
  const free = claimable.filter((day) => !taken.has(day)).sort((a, b) => a - b);
  const movable = claimable
    .filter((day) => taken.has(day) && !frozen.includes(day))
    .sort((a, b) => b - a);

  const moves: DayMove[] = [];
  for (const from of movable) {
    const to = free[0];
    if (to === undefined || to > from) break;
    free.shift();
    moves.push({ from, to });
  }
  return moves;
}

/**
 * The moves that put the Submission on Day `from` onto Day `to`. If `to` is
 * already claimed, whoever is there is shifted to the closest Day still
 * available — free and movable once `from` has been vacated, so `from` itself
 * when nothing is nearer. A tie goes to the earlier Day, keeping the free ones
 * towards the end.
 *
 * Both Days must be in `movable` (see `movableDays`): a Day before today stays
 * as it opened. Null when the move is not allowed; empty when there is nothing to do.
 * When someone is shifted, theirs is always the second move.
 */
export function moveWithShift(
  claimed: number[],
  movable: number[],
  from: number,
  to: number,
): [DayMove] | [DayMove, DayMove] | [] | null {
  const taken = new Set(claimed);
  if (!taken.has(from) || !movable.includes(from) || !movable.includes(to)) return null;
  if (from === to) return [];
  if (!taken.has(to)) return [{ from, to }];

  taken.delete(from);
  const shiftTo = movable
    .filter((day) => day !== to && !taken.has(day))
    .sort((a, b) => Math.abs(a - to) - Math.abs(b - to) || a - b)[0];
  return [
    { from, to },
    { from: to, to: shiftTo },
  ];
}

/**
 * Where every Submission goes when a Calendar's start changes from `from` to
 * `to`: each keeps the date it reveals on. One whose date falls before the new
 * first Day goes to the closest Day still claimable under the new start, the
 * earlier one on a tie. Null when that cannot be done: a claimed Day has
 * already revealed (it stays as it opened), or there is nowhere left to put
 * someone.
 */
export function startChangeMoves(
  claimed: number[],
  from: Span,
  to: Span,
  now: Date,
): DayMove[] | null {
  if (claimed.some((day) => day <= revealedDayCount(from, now))) return null;

  const shift = daysBetween(season(to).first, season(from).first);
  const claimable = claimableDays(to, now);
  const placed = new Set<number>();
  const moves: DayMove[] = [];
  const outside: number[] = [];
  for (const day of [...claimed].sort((a, b) => a - b)) {
    const next = day + shift;
    if (claimable.includes(next)) {
      placed.add(next);
      moves.push({ from: day, to: next });
    } else {
      outside.push(day);
    }
  }
  for (const day of outside) {
    const target = day + shift;
    const nearest = claimable
      .filter((candidate) => !placed.has(candidate))
      .sort((a, b) => Math.abs(a - target) - Math.abs(b - target) || a - b)[0];
    if (nearest === undefined) return null;
    placed.add(nearest);
    moves.push({ from: day, to: nearest });
  }
  return moves;
}
