import { headers } from 'next/headers';

/**
 * Where the app lives in production. Used wherever an absolute address has to
 * point there no matter which host is serving the request: link previews and
 * the images and links in emails.
 */
export const SITE_URL = 'https://adventdelights.club';

/** The origin the current request came in on, for links copied or emailed from it. */
export async function requestOrigin() {
  const incoming = await headers();
  return `${incoming.get('x-forwarded-proto') ?? 'http'}://${incoming.get('host')}`;
}
