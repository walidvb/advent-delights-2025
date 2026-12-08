import { revealedDayCount } from '@/app/advent/reveal';
import { getCalendarPayload } from '@/lib/calendar-payload';
import { listActiveCalendarSlugs } from '@/lib/calendars';
import type { ListedCalendar } from '@/app/CalendarsList';

const DAY = 24 * 60 * 60 * 1000;

/**
 * Every active Public Calendar, with the Days its viewers may have opened. The
 * page lists them whatever the date: before Day 1 the doors are sealed, and
 * after the 24th they sit under Archive.
 *
 * Reveal is judged on the viewer's device, so the server sends the Days that
 * have revealed anywhere on Earth (a day ahead of its own date) and the client
 * trims to its own.
 */
export async function listedCalendars(): Promise<ListedCalendar[]> {
  const now = new Date();
  const horizon = new Date(now.getTime() + DAY);
  const payloads = await Promise.all((await listActiveCalendarSlugs()).map(getCalendarPayload));

  return payloads.flatMap((calendar) => {
    if (!calendar) return [];
    const span = { year: calendar.year, start_mode: calendar.start_mode };
    const revealed = revealedDayCount(span, horizon);
    return [
      {
        slug: calendar.slug,
        name: calendar.name,
        year: calendar.year,
        span,
        variants: calendar.variants,
        days: calendar.days.filter((day) => day.dayIndex < revealed && Object.keys(day.tracks).length > 0),
      },
    ];
  });
}
