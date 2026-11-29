/**
 * Reading a Contributor's typed answers out of a form, with no server in it, so
 * the browser can read a draft it kept back exactly as the server would — see
 * `src/lib/stale-deploy.ts`.
 */
import type { SubmissionDraft, Variant } from './submissions';

/** Longest a credited name, a title or a link is allowed to be. */
export const SHORT = 200;
export const LINK = 500;
export const PROSE = 2000;

export const text = (value: FormDataEntryValue | null, max: number) =>
  String(value ?? '')
    .trim()
    .slice(0, max);

/** Whatever they typed, trimmed and clamped. Rejects nothing — `draftProblem` does that. */
export function readDraft(formData: FormData, variants: Variant[]): SubmissionDraft {
  return {
    creditedTo: text(formData.get('credited_to'), SHORT),
    link: text(formData.get('link'), LINK),
    instagram: text(formData.get('instagram'), SHORT),
    email: text(formData.get('email'), SHORT),
    tracks: Object.fromEntries(
      variants.map(({ variant }) => [
        variant,
        {
          url: text(formData.get(`${variant}.url`), LINK),
          title: text(formData.get(`${variant}.title`), SHORT),
          artist: text(formData.get(`${variant}.artist`), SHORT),
          description: text(formData.get(`${variant}.description`), PROSE),
          buyLink: text(formData.get(`${variant}.buy_link`), LINK),
          coverUrl: text(formData.get(`${variant}.cover_url`), LINK),
          // Deliberately unchecked. A forged key can only point a Contributor's
          // own Day at another cover — every object under `/cover/` is public to
          // anyone holding a Slug — or at nothing, giving them a broken tile
          // rather than the fallback, which is their own doing and their own
          // edit link to fix. `coverPath` encodes it a segment at a time, so it
          // cannot escape the route or become markup. Requiring the `uploads/`
          // prefix was the alternative and was rejected: it would silently wipe
          // the seeded `covers/…` keys the moment one of those is ever edited.
          coverKey: text(formData.get(`${variant}.cover_key`), SHORT),
          providerTrackId: text(formData.get(`${variant}.provider_track_id`), SHORT),
          streamUrl: '',
        },
      ]),
    ),
  };
}
