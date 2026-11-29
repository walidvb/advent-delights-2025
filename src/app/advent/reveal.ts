/**
 * Reveal rules: which of a Calendar's Days have revealed, and which may still
 * be claimed.
 *
 * Reveal is an honour system judged against the viewer's own device, so these
 * are plain functions of a Calendar's year and a moment — no clock read, no
 * timezone handling, no year written in. Callers pass `new Date()`.
 */

/**
 * The first year whose Calendars run from the 29th of November to the 24th of
 * December. Earlier Calendars kept their twenty-five Days in December, and an
 * Archive keeps the dates it opened on.
 */
const LONG_SEASON_FROM = 2026;

const NOVEMBER = 10;
const DECEMBER = 11;

/** When a Calendar's Day 1 reveals, and how many Days it has. */
function season(year: number): { first: Date; days: number } {
  return year >= LONG_SEASON_FROM
    ? { first: new Date(year, NOVEMBER, 29), days: 26 }
    : { first: new Date(year, DECEMBER, 1), days: 25 };
}

/** Local midnight `days` dates after `date`'s own. */
function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/**
 * How many Days a Calendar has: twenty-six, the 29th of November to the 24th
 * of December — twenty-five, all in December, before 2026.
 */
export function daysInCalendar(year: number): number {
  return season(year).days;
}

/** The calendar date Day `day` reveals on. */
export function dayDate(year: number, day: number): Date {
  return addDays(season(year).first, day - 1);
}

/** "November 29", "December 24": the date a Day reveals on, for display. */
export function dayDateLabel(year: number, day: number): string {
  const date = dayDate(year, day);
  return `${date.getMonth() === NOVEMBER ? 'November' : 'December'} ${date.getDate()}`;
}

/** Weeks run Monday to Sunday, so Day 1 sits under its own weekday. */
export function gridOffset(year: number): number {
  return (season(year).first.getDay() + 6) % 7;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * How many of a Calendar's Days have revealed at `now`: none before Day 1's
 * date, one more per elapsed date, all of them once the last one is past. Days
 * are numbered from 1, so the count is also the highest Day that has revealed.
 */
export function revealedDayCount(year: number, now: Date): number {
  const { first } = season(year);
  const today = addDays(now, 0);
  // Rounded: a daylight-saving change makes a local day 23 or 25 hours long.
  const elapsed = Math.round((today.getTime() - first.getTime()) / MS_PER_DAY);
  return Math.max(0, Math.min(daysInCalendar(year), elapsed + 1));
}

/**
 * The Days a Contributor may still claim: only the ones that have not revealed.
 * A Day nobody claimed before it revealed stays empty for good.
 */
export function claimableDays(year: number, now: Date): number[] {
  const revealed = revealedDayCount(year, now);
  return Array.from(
    { length: daysInCalendar(year) - revealed },
    (_, i) => revealed + 1 + i
  );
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
export function isArchived(year: number, now: Date): boolean {
  return now >= dayDate(year, daysInCalendar(year) + 1);
}

/** How long before Day 1 a Calendar stops dealing Days at random. */
const EARLIEST_FILL_DAYS_BEFORE = 5;

/**
 * Whether a new Submission takes the earliest free Day instead of a random one:
 * from five days before Day 1's date onwards. That close to
 * the first door, a random deal could leave Day 1 empty while Day 20 fills; the
 * earliest one keeps the gaps at the end, where the Curator still has time.
 */
export function fillsEarliest(year: number, now: Date): boolean {
  return now >= addDays(season(year).first, -EARLIEST_FILL_DAYS_BEFORE);
}

/** One Submission going from one Day to another. */
export type DayMove = { from: number; to: number };

/** Days a compaction never moves: the last two doors are the Curator's to keep. */
function frozenDays(year: number): number[] {
  const last = daysInCalendar(year);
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
  year: number,
): DayMove[] {
  const frozen = frozenDays(year);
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
 * available — free and claimable once `from` has been vacated, so `from` itself
 * when nothing is nearer. A tie goes to the earlier Day, keeping the free ones
 * towards the end.
 *
 * Both Days must still be claimable: a Day that has revealed stays as it
 * opened. Null when the move is not allowed; empty when there is nothing to do.
 * When someone is shifted, theirs is always the second move.
 */
export function moveWithShift(
  claimed: number[],
  claimable: number[],
  from: number,
  to: number,
): [DayMove] | [DayMove, DayMove] | [] | null {
  const taken = new Set(claimed);
  if (!taken.has(from) || !claimable.includes(from) || !claimable.includes(to)) return null;
  if (from === to) return [];
  if (!taken.has(to)) return [{ from, to }];

  taken.delete(from);
  const shiftTo = claimable
    .filter((day) => day !== to && !taken.has(day))
    .sort((a, b) => Math.abs(a - to) - Math.abs(b - to) || a - b)[0];
  return [
    { from, to },
    { from: to, to: shiftTo },
  ];
}
