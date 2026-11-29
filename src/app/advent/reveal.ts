/**
 * Reveal rules: which of a Calendar's Days have revealed, and which may still
 * be claimed.
 *
 * Reveal is an honour system judged against the viewer's own device, so these
 * are plain functions of a Calendar's year and a moment — no clock read, no
 * timezone handling, no year written in. Callers pass `new Date()`.
 */

/** A Calendar is twenty-five Days, in December. */
export const DAYS_IN_CALENDAR = 25;

const DECEMBER = 11;

/**
 * How many of a Calendar's Days have revealed at `now`: none before December of
 * its year, one more per elapsed December date, all of them once that December
 * is past. Days are numbered 1–25, so the count is also the highest Day that
 * has revealed.
 */
export function revealedDayCount(year: number, now: Date): number {
  if (now.getFullYear() !== year) {
    return now.getFullYear() < year ? 0 : DAYS_IN_CALENDAR;
  }
  if (now.getMonth() < DECEMBER) {
    return 0;
  }
  return Math.min(DAYS_IN_CALENDAR, now.getDate());
}

/**
 * The Days a Contributor may still claim: only the ones that have not revealed.
 * A Day nobody claimed before it revealed stays empty for good.
 */
export function claimableDays(year: number, now: Date): number[] {
  const revealed = revealedDayCount(year, now);
  return Array.from(
    { length: DAYS_IN_CALENDAR - revealed },
    (_, i) => revealed + 1 + i
  );
}

/**
 * Whether a Calendar has become an Archive: the 25th is over, so every Day is
 * open, nothing more can be added, and nothing already there can be changed.
 *
 * Deliberately a day later than the point where `claimableDays` runs out. That
 * one is about claiming, and a Day cannot be claimed once it has opened; this
 * one is about the Calendar being finished. On the 25th itself the last Day is
 * still opening, and a Contributor should still be able to fix a broken link in
 * it.
 */
export function isArchived(year: number, now: Date): boolean {
  return now >= new Date(year, DECEMBER, 26);
}

/** How long before December a Calendar stops dealing Days at random. */
const EARLIEST_FILL_DAYS_BEFORE = 5;

/**
 * Whether a new Submission takes the earliest free Day instead of a random one:
 * from five days before December of the Calendar's year onwards. That close to
 * the first door, a random deal could leave Day 1 empty while Day 20 fills; the
 * earliest one keeps the gaps at the end, where the Curator still has time.
 */
export function fillsEarliest(year: number, now: Date): boolean {
  return now >= new Date(year, DECEMBER, 1 - EARLIEST_FILL_DAYS_BEFORE);
}

/** Days a compaction never moves: the last two doors are the Curator's to keep. */
export const FROZEN_DAYS = [24, 25];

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
): { from: number; to: number }[] {
  const taken = new Set(claimed);
  const free = claimable.filter((day) => !taken.has(day)).sort((a, b) => a - b);
  const movable = claimable
    .filter((day) => taken.has(day) && !FROZEN_DAYS.includes(day))
    .sort((a, b) => b - a);

  const moves: { from: number; to: number }[] = [];
  for (const from of movable) {
    const to = free[0];
    if (to === undefined || to > from) break;
    free.shift();
    moves.push({ from, to });
  }
  return moves;
}
