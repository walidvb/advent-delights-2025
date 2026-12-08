import { getCloudflareContext } from '@opennextjs/cloudflare';
import { compactionMoves, daysInCalendar, upcomingDays, type StartMode } from '@/app/advent/reveal';
import { purgeCalendarPayload } from './calendar-payload';

/**
 * Calendar management: create, list and configure a Curator's Calendars.
 *
 * Every read and write here is scoped by `curator_id`, so a Curator can neither
 * see nor edit a Calendar they do not own — there is no unscoped lookup by id
 * in this module to reach for by accident. The one exception is an Admin, whom
 * `getOwnedCalendar` treats as owning every Calendar, so that they can open any
 * Calendar's backend from `/admin` and act there as its Curator.
 */

/** The Slug a write settled on, and whether the one asked for was already taken. */
export type ChosenSlug = { slug: string; taken: boolean };

export type Calendar = {
  id: string;
  name: string;
  description: string;
  year: number;
  /** Where its Days start — see `StartMode`. */
  start_mode: StartMode;
  slug: string;
  submit_slug: string;
  is_public: number;
  /** The Curator fills every Day themselves — see `fillDay`. Switched by `setOwnSelfFilled`. */
  self_filled: number;
  /** The uploaded logo's object key, empty for none: the header shows the name instead. */
  logo_key: string;
};

/** A Calendar plus how many Days have a Submission, for the list's dot-grid. */
export type CalendarWithCount = Calendar & {
  claimedCount: number;
  /** Who has submitted, most recent first, each name once. Never which Day is whose. */
  participants: string[];
  /** How many claimed Days a compaction would pull up into free ones. */
  movableCount: number;
};

/**
 * How many Tracks a Day holds, chosen when the Calendar is created and fixed
 * after: two Variants to switch between, or one neutral Variant and no switch.
 * The labels are stored per Calendar but unused for now.
 */
export type CalendarShape = 'one' | 'two';

const VARIANTS: Record<CalendarShape, { variant: string; label: string }[]> = {
  two: [
    { variant: 'light', label: 'Light' },
    { variant: 'heavy', label: 'Heavy' },
  ],
  one: [{ variant: 'track', label: 'Track' }],
};

/** The shape of a key `uploadLogoAction` hands out. */
export const LOGO_KEY = /^logos\/[0-9a-f]{32}\.(jpg|png|webp)$/;

/** Longest a derived Slug gets before a numeric suffix is even considered. */
const MAX_SLUG_LENGTH = 60;

/**
 * The Submit slug's own small vocabulary — musical, so `mellow-tempo` reads as
 * belonging here rather than as a password. Picked from the codebase's own
 * domain, not a general-purpose word list: no library does "musical" for you,
 * and two short arrays are the whole of what a trivial one would buy.
 */
const SUBMIT_ADJECTIVES = [
  'mellow', 'moody', 'dreamy', 'groovy', 'hazy', 'velvet', 'electric', 'acoustic',
  'analog', 'muted', 'distant', 'golden', 'midnight', 'vintage', 'cosmic', 'lofi',
  'humming', 'echoing', 'faded', 'silver', 'amber', 'sonic', 'tender', 'wistful',
  'restless', 'gentle', 'wandering', 'glowing', 'hollow', 'hushed', 'radiant',
  'tangled', 'drifting', 'smoky', 'quiet', 'tidal', 'warped', 'crimson', 'azure',
  'looping', 'staticky', 'dusty', 'shimmering', 'brassy', 'wintry',
];
const SUBMIT_NOUNS = [
  'tempo', 'chorus', 'cassette', 'vinyl', 'reverb', 'echo', 'melody', 'rhythm',
  'harmony', 'cadence', 'refrain', 'bassline', 'groove', 'riff', 'bridge', 'verse',
  'hook', 'drone', 'static', 'hum', 'tremolo', 'feedback', 'mixtape', 'playlist',
  'encore', 'crescendo', 'coda', 'sonata', 'ballad', 'anthem', 'lullaby', 'waltz',
  'sample', 'remix', 'session', 'jukebox', 'turntable', 'speaker', 'amplifier',
  'interlude', 'fadeout', 'downbeat', 'overtone',
];

const pick = (words: string[]) => words[Math.floor(Math.random() * words.length)];

/** Two musical words, e.g. `mellow-tempo` — readable, but still the secret half. */
function submitSlugCandidate() {
  return `${pick(SUBMIT_ADJECTIVES)}-${pick(SUBMIT_NOUNS)}`;
}

/**
 * A submit_slug nothing else already holds. Collisions are for real here, not
 * theoretical — this vocabulary is small on purpose, so a plain random pick can
 * repeat far sooner than 122 random bits ever would. A numeral is appended
 * after a run of bad luck rather than trying forever.
 */
async function freeSubmitSlug(): Promise<string> {
  const database = await db();
  for (let attempt = 1; attempt <= 20; attempt++) {
    const candidate = attempt <= 15 ? submitSlugCandidate() : `${submitSlugCandidate()}-${attempt}`;
    const taken = await database
      .prepare('select 1 from calendars where submit_slug = ?1')
      .bind(candidate)
      .first();
    if (!taken) return candidate;
  }
  // Bounded above only to guarantee this returns; a Calendar can be created
  // without ever actually exhausting a few-thousand-word space.
  return `${submitSlugCandidate()}-${crypto.randomUUID().slice(0, 4)}`;
}

/** Readable words, not single letters — the Slug is shared with humans. */
export const calendarPath = (slug: string) => `/calendar/${slug}`;
export const submitPath = (submitSlug: string) => `/submit/${submitSlug}`;

async function db() {
  const { env } = await getCloudflareContext({ async: true });
  return env.DB;
}

/**
 * A readable address from whatever was typed: accents folded, everything else
 * collapsed to single hyphens. Never empty, so a name of pure punctuation still
 * gets an address.
 */
export function slugify(raw: string) {
  const slug = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/^-+|-+$/g, '');
  return slug || 'calendar';
}

/**
 * `base`, or `base-2`, `base-3`… — a taken Slug gets a suffix rather than a
 * rejection. `exceptId` lets a Calendar keep the Slug it already holds.
 *
 * `taken` says whether the base had to be given up, so the Curator can be told
 * they got a variation rather than left to notice it.
 *
 * ponytail: checks candidates one query at a time, and a Slug taken between the
 * check and the insert would fail on the unique constraint. Communities are not
 * created concurrently in the thousands; retry the insert if that ever changes.
 */
async function freeSlug(base: string, exceptId: string | null): Promise<ChosenSlug> {
  const database = await db();
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? base : `${base}-${n}`;
    const taken = await database
      .prepare('select 1 from calendars where slug = ?1 and id is not ?2')
      .bind(candidate, exceptId)
      .first();
    if (!taken) return { slug: candidate, taken: n > 1 };
  }
}

/**
 * Creates a Calendar for the current year and returns the Slug it got, or
 * `'name'` if there was no name to derive an address from.
 *
 * The Submit slug is two musical words, generated here and never derived from
 * the name — it is the secret half of the pair, just a readable one now
 * rather than a hex blob.
 */
export async function createCalendar(
  curatorId: string,
  rawName: string,
  rawDescription: string,
  shape: CalendarShape,
  selfFilled: boolean,
): Promise<ChosenSlug | 'name'> {
  const name = rawName.trim();
  if (!name) return 'name';

  const id = crypto.randomUUID();
  const [slug, submitSlug] = await Promise.all([freeSlug(slugify(name), null), freeSubmitSlug()]);
  const database = await db();

  await database.batch([
    database
      .prepare(
        // Public by default; the Curator can make it private in Settings.
        `insert into calendars (id, curator_id, name, description, year, slug, submit_slug, is_public, self_filled, created_at)
         values (?1, ?2, ?3, ?4, ?5, ?6, ?7, 1, ?8, ?9)`,
      )
      .bind(
        id,
        curatorId,
        name,
        rawDescription.trim(),
        new Date().getFullYear(),
        slug.slug,
        submitSlug,
        selfFilled ? 1 : 0,
        Date.now(),
      ),
    ...VARIANTS[shape].map((v, position) =>
      database
        .prepare('insert into calendar_variants (calendar_id, variant, label, position) values (?1, ?2, ?3, ?4)')
        .bind(id, v.variant, v.label, position),
    ),
  ]);

  return slug;
}

/**
 * Slugs of the Public Calendars at least half filled, newest year first. An
 * empty one has nothing to play and a mostly bare one reads as abandoned.
 */
export async function listActiveCalendarSlugs(): Promise<string[]> {
  const { results } = await (await db())
    .prepare(
      `select c.slug, c.year, c.start_mode, count(s.id) as claimed
         from calendars c
         join submissions s on s.calendar_id = c.id
        where c.is_public = 1
        group by c.id
        order by c.year desc, c.created_at`,
    )
    .all<{ slug: string; year: number; start_mode: StartMode; claimed: number }>();
  return results.filter((c) => c.claimed * 2 >= daysInCalendar(c)).map((c) => c.slug);
}

export async function listCalendars(curatorId: string): Promise<CalendarWithCount[]> {
  const { results } = await (await db())
    .prepare(
      `select c.id, c.name, c.description, c.year, c.start_mode, c.slug, c.submit_slug, c.is_public, c.self_filled,
              c.logo_key, count(s.id) as claimedCount
         from calendars c
         left join submissions s on s.calendar_id = c.id
        where c.curator_id = ?1
        group by c.id
        order by c.created_at desc`,
    )
    .bind(curatorId)
    .all<Omit<CalendarWithCount, 'participants' | 'movableCount'>>();

  // Name and Day, newest first: no tracks column, so the dashboard can't spoil
  // anything. The Day is only counted, for the compact button — never paired
  // with a name on the page.
  const { results: submissions } = await (await db())
    .prepare(
      `select s.calendar_id, s.credited_to, s.day
         from submissions s
         join calendars c on c.id = s.calendar_id
        where c.curator_id = ?1
        order by s.created_at desc`,
    )
    .bind(curatorId)
    .all<{ calendar_id: string; credited_to: string; day: number }>();

  // A Set keeps each name at its latest Submission.
  const participants = new Map<string, Set<string>>();
  const days = new Map<string, number[]>();
  for (const row of submissions) {
    const names = participants.get(row.calendar_id) ?? new Set<string>();
    names.add(row.credited_to);
    participants.set(row.calendar_id, names);
    days.set(row.calendar_id, [...(days.get(row.calendar_id) ?? []), row.day]);
  }

  const now = new Date();
  return results.map((calendar) => ({
    ...calendar,
    participants: [...(participants.get(calendar.id) ?? [])],
    movableCount: compactionMoves(
      days.get(calendar.id) ?? [],
      upcomingDays(calendar, now),
      calendar,
    ).length,
  }));
}

/**
 * The Calendar, or null if it does not exist or is somebody else's — unless
 * `curatorId` is an Admin's, who may manage any Calendar. Every ownership check
 * in the Curator's backend goes through here, so this is the whole of what lets
 * an Admin in.
 */
export async function getOwnedCalendar(id: string, curatorId: string) {
  return await (await db())
    .prepare(
      `select id, name, description, year, start_mode, slug, submit_slug, is_public, self_filled, logo_key
         from calendars
        where id = ?1
          and (curator_id = ?2 or exists (select 1 from curators where id = ?2 and admin = 1))`,
    )
    .bind(id, curatorId)
    .first<Calendar>();
}

/**
 * Saves the editable fields of a Calendar the Curator owns. The Slug is not
 * one of them: it is fixed at creation, so links already sent keep working.
 *
 * Nothing is written when the Calendar is not theirs.
 */
export async function updateCalendar(
  id: string,
  curatorId: string,
  fields: {
    name: string;
    description: string;
    isPublic: boolean;
    logoKey: string;
  },
): Promise<void> {
  const existing = await getOwnedCalendar(id, curatorId);
  if (!existing) return;

  await (await db())
    .prepare(
      // Ownership was settled by `getOwnedCalendar` above, Admins included.
      `update calendars set name = ?2, description = ?3, is_public = ?4, logo_key = ?5
         where id = ?1`,
    )
    .bind(
      id,
      fields.name.trim() || existing.name,
      fields.description.trim(),
      fields.isPublic ? 1 : 0,
      // Only a key `uploadLogoAction` could have made, so a forged field can't
      // point the header at somebody else's upload. Anything else keeps the logo.
      fields.logoKey === '' || LOGO_KEY.test(fields.logoKey) ? fields.logoKey : existing.logo_key,
    )
    .run();

  // The Calendar has been written to, so its cached payload is stale.
  await purgeCalendarPayload(existing.slug);
}

/**
 * Switches who fills a Calendar the Curator owns: themselves (Self-filled) or
 * Contributors through the Submit slug. Nothing is written when it is not
 * theirs. No payload purge: the flag changes nothing a viewer sees.
 */
export async function setOwnSelfFilled(id: string, curatorId: string, selfFilled: boolean): Promise<void> {
  if (!(await getOwnedCalendar(id, curatorId))) return;
  await (await db())
    .prepare('update calendars set self_filled = ?2 where id = ?1')
    .bind(id, selfFilled ? 1 : 0)
    .run();
}
