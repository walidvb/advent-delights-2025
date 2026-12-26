import { edgeCache, getCalendarPayload } from '@/lib/calendar-payload';
import { listActiveCalendarSlugs } from '@/lib/calendars';
import type { ListedCalendar } from '@/app/CalendarsList';

/** How long the home page's list is kept: a new Calendar or Track shows within this. */
const LIST_MAX_AGE = 2 * 60 * 60;

/** The cached list's address. Not a real URL; nothing ever fetches it. */
const LIST_KEY = 'https://listed-calendars.invalid/v1';

/**
 * Every active Public Calendar, with every filled Day, from a cache that lasts
 * two hours. The page lists them whatever the date: before Day 1 the doors are
 * sealed, and from the 1st of January they sit under Archive.
 *
 * Days not yet revealed ship too: the client trims to the viewer's own date,
 * so one cached list serves every time zone and every hour.
 */
export async function listedCalendars(): Promise<ListedCalendar[]> {
  const cache = edgeCache();
  const cached = await cache?.match(LIST_KEY);
  if (cached) return (await cached.json()) as ListedCalendar[];

  const payloads = await Promise.all((await listActiveCalendarSlugs()).map(getCalendarPayload));
  const list = payloads.flatMap((calendar) =>
    calendar
      ? [
          {
            slug: calendar.slug,
            name: calendar.name,
            year: calendar.year,
            span: { year: calendar.year, start_mode: calendar.start_mode },
            variants: calendar.variants,
            days: calendar.days.filter((day) => Object.keys(day.tracks).length > 0),
          },
        ]
      : [],
  );

  await cache?.put(
    LIST_KEY,
    new Response(JSON.stringify(list), {
      headers: { 'content-type': 'application/json', 'cache-control': `public, max-age=${LIST_MAX_AGE}` },
    }),
  );
  return list;
}
