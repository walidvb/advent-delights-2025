/**
 * A Contributor's Instagram, however they typed it: `name`, `@name`,
 * `instagram.com/name`, or a full profile URL with its query string. All of
 * them come out as the bare handle, which is what is stored.
 *
 * `''` for nothing typed, `null` for something that isn't a handle at all.
 */
const NOT_PROFILES = new Set(['p', 'reel', 'reels', 'stories', 'explore', 'tv']);

export function instagramHandle(raw: string): string | null {
  let value = raw.trim();
  if (!value) return '';

  const url = value.match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:instagram\.com|instagr\.am)\/([^/?#]+)/i);
  if (url) {
    // A post, reel or story link, not a profile.
    if (NOT_PROFILES.has(url[1].toLowerCase())) return null;
    value = url[1];
  }
  value = value.replace(/^@/, '');

  // Instagram's own rule: letters, digits, dots and underscores, up to 30.
  return /^[A-Za-z0-9._]{1,30}$/.test(value) ? value.toLowerCase() : null;
}

export const instagramUrl = (handle: string) => `https://www.instagram.com/${handle}/`;
