import type { EventKind } from './analytics';

/**
 * How a play started: `click` on a play button, `open` with its door, `skip`
 * from the player's next and previous buttons, `auto` when the last Track
 * ended or failed.
 */
export type PlayStart = 'click' | 'open' | 'skip' | 'auto';

/**
 * Sends one analytics event for the Calendar at `slug` (null for a home page
 * view), from the browser. Fire
 * and forget: `sendBeacon` survives the page being closed or navigated away.
 * See `src/lib/analytics.ts` for what is kept.
 */
export function track(
  slug: string | null,
  kind: EventKind,
  event: { day?: number; variant?: string; detail?: string } = {},
) {
  navigator.sendBeacon(
    '/api/stat',
    JSON.stringify({
      slug,
      kind,
      ...event,
      ref: document.referrer,
      // Doors and the player on the home page act for a Calendar from there.
      home: location.pathname === '/',
      hour: new Date().getHours(),
    }),
  );
}
