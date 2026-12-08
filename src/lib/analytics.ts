import { getCloudflareContext } from '@opennextjs/cloudflare';
import { randomToken, sha256, type Curator } from './auth';

/**
 * Built-in analytics: what viewers do on a Calendar, recorded by the page
 * itself (see `track`) and read back on the Curator's dashboard.
 *
 * Nothing identifies a viewer. There is no cookie, and no IP address is kept:
 * a visitor is a hash of IP and user agent under a salt that is replaced every
 * date, so unique visitors can be counted within one date and never followed
 * from one date to the next.
 */

export const EVENT_KINDS = ['view', 'submit_view', 'open', 'play', 'variant', 'outbound'] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

/** What the page sends: the event, plus what only the browser knows. */
export type IncomingEvent = {
  slug: string;
  kind: EventKind;
  day?: number;
  variant?: string;
  detail?: string;
  /** `document.referrer`. */
  ref?: string;
  /** Sent from the home page rather than the Calendar's own. */
  home?: boolean;
  /** The viewer's local hour. */
  hour?: number;
};

const VARIANTS = ['light', 'heavy', 'track'];
const BOT = /bot|crawl|spider|slurp|preview|headless|facebookexternalhit|whatsapp\/|lighthouse/i;

/** Referrer hosts worth a name of their own; anything else is shown by host. */
const KNOWN_HOSTS: [RegExp, string][] = [
  [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)threads\.(net|com)$/, 'threads'],
  [/(^|\.)facebook\.com$|(^|\.)fb\.com$/, 'facebook'],
  [/(^|\.)google\./, 'google'],
  [/^t\.co$|(^|\.)twitter\.com$|^x\.com$/, 'x'],
  [/(^|\.)whatsapp\.com$/, 'whatsapp'],
  [/(^|\.)linktr\.ee$/, 'linktree'],
];

/**
 * Where a visit came from. A link tapped in Instagram (or Threads, or
 * Facebook) opens in the app's own browser, which names the app in its user
 * agent but usually sends no referrer, so the user agent is read first. Then
 * the referrer's host. No referrer at all is `direct`, which is also where
 * links opened from WhatsApp or Messages land.
 */
function sourceOf(referrer: string, userAgent: string, ownHost: string) {
  if (/Instagram/.test(userAgent)) return 'instagram';
  if (/Barcelona/.test(userAgent)) return 'threads';
  if (/FBAN|FBAV|FB_IAB/.test(userAgent)) return 'facebook';
  let host = '';
  try {
    host = new URL(referrer).hostname.replace(/^www\./, '');
  } catch {}
  if (!host) return 'direct';
  if (host === ownHost.replace(/^www\./, '')) return 'internal';
  return KNOWN_HOSTS.find(([pattern]) => pattern.test(host))?.[1] ?? host;
}

function deviceOf(userAgent: string) {
  if (/iPad|Tablet/i.test(userAgent)) return 'tablet';
  if (/Mobi|Android|iPhone/i.test(userAgent)) return 'mobile';
  return 'desktop';
}

async function db() {
  const { env } = await getCloudflareContext({ async: true });
  return env.DB;
}

/**
 * Today's salt, made on first use. Every call also deletes older ones, so a
 * past date's salt is gone by the first event of the next date.
 */
async function todaysSalt(database: D1Database, date: string) {
  const [, , current] = await database.batch<{ salt: string }>([
    database.prepare('insert or ignore into salts (date, salt) values (?1, ?2)').bind(date, randomToken()),
    database.prepare('delete from salts where date < ?1').bind(date),
    database.prepare('select salt from salts where date = ?1').bind(date),
  ]);
  return current.results[0].salt;
}

/**
 * Stores one event. Anything malformed, from a bot, or for no Calendar is
 * dropped, and so is anything done by the Calendar's own Curator or an Admin
 * while signed in: their checks would otherwise fill the numbers.
 */
export async function recordEvent(event: IncomingEvent, request: Request, viewer: Curator | null) {
  if (viewer?.isAdmin) return;
  const userAgent = request.headers.get('user-agent') ?? '';
  if (!userAgent || BOT.test(userAgent)) return;
  if (!EVENT_KINDS.includes(event.kind) || typeof event.slug !== 'string') return;

  const database = await db();
  const calendar = await database
    .prepare('select id, curator_id from calendars where slug = ?1')
    .bind(event.slug)
    .first<{ id: string; curator_id: string }>();
  if (!calendar || calendar.curator_id === viewer?.id) return;

  const now = new Date();
  const ip = request.headers.get('cf-connecting-ip') ?? '';
  const salt = await todaysSalt(database, now.toISOString().slice(0, 10));
  const { cf } = await getCloudflareContext({ async: true });
  const day = Number.isInteger(event.day) && event.day! >= 1 && event.day! <= 31 ? event.day! : null;
  const hour = Number.isInteger(event.hour) && event.hour! >= 0 && event.hour! <= 23 ? event.hour! : null;

  await database
    .prepare(
      `insert into events (calendar_id, at, kind, day, variant, detail, source, device, country, hour, visitor)
       values (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`,
    )
    .bind(
      calendar.id,
      now.getTime(),
      event.kind,
      day,
      VARIANTS.includes(event.variant ?? '') ? event.variant! : null,
      String(event.detail ?? '').slice(0, 100),
      event.home === true ? 'home' : sourceOf(String(event.ref ?? ''), userAgent, new URL(request.url).hostname),
      deviceOf(userAgent),
      typeof cf?.country === 'string' ? cf.country : '',
      hour,
      (await sha256(`${salt}|${ip}|${userAgent}`)).slice(0, 16),
    )
    .run();
}

/** One bar: a label and its count. */
export type Bar = { label: string; count: number };

export type CalendarAnalytics = {
  views: number;
  /** Unique visitors per date, summed: someone back on three dates counts three times. */
  visitors: number;
  opens: number;
  plays: number;
  /** Opens of a Day after the date it revealed on. */
  lateOpens: number;
  submitVisitors: number;
  outbound: number;
  /** Visitors per UTC date, oldest first. */
  byDate: Bar[];
  /** Visitors per source, most first. */
  sources: Bar[];
  /** Per Day: doors opened, plays someone chose, plays that started on their own. */
  days: { day: number; opens: number; chosen: number; auto: number }[];
  /** Plays by how they started. */
  playHow: Bar[];
  /** Visitors by their own local hour, 0–23. */
  hours: Bar[];
  devices: Bar[];
  countries: Bar[];
};

/**
 * Everything the dashboard's Analytics section shows, for one Calendar. The
 * caller has already checked the Curator may see it.
 */
export async function getAnalytics(calendarId: string): Promise<CalendarAnalytics> {
  const database = await db();
  const all = <T>(sql: string) => database.prepare(sql).bind(calendarId).all<T>().then((r) => r.results);
  // A visitor hash is only meaningful within its date.
  const visitor = `visitor || date(at / 1000, 'unixepoch')`;

  const [totals, byDate, sources, days, playHow, hours, devices, countries] = await Promise.all([
    all<Omit<CalendarAnalytics, 'byDate' | 'sources' | 'days' | 'playHow' | 'hours' | 'devices' | 'countries'>>(
      `select count(*) filter (where kind = 'view') as views,
              count(distinct case when kind != 'submit_view' then ${visitor} end) as visitors,
              count(*) filter (where kind = 'open') as opens,
              count(*) filter (where kind = 'play') as plays,
              count(*) filter (where kind = 'open' and detail = 'late') as lateOpens,
              count(distinct case when kind = 'submit_view' then ${visitor} end) as submitVisitors,
              count(*) filter (where kind = 'outbound') as outbound
         from events where calendar_id = ?1`,
    ),
    all<Bar>(
      `select date(at / 1000, 'unixepoch') as label, count(distinct visitor) as count
         from events where calendar_id = ?1 and kind != 'submit_view'
        group by label order by label`,
    ),
    all<Bar>(
      `select source as label, count(distinct ${visitor}) as count
         from events where calendar_id = ?1 and kind != 'submit_view' and source != 'internal'
        group by label order by count desc limit 8`,
    ),
    all<CalendarAnalytics['days'][number]>(
      `select day,
              count(*) filter (where kind = 'open') as opens,
              count(*) filter (where kind = 'play' and detail in ('click', 'open')) as chosen,
              count(*) filter (where kind = 'play' and detail in ('skip', 'auto')) as auto
         from events where calendar_id = ?1 and day is not null and kind in ('open', 'play')
        group by day order by day`,
    ),
    all<Bar>(
      `select detail as label, count(*) as count
         from events where calendar_id = ?1 and kind = 'play'
        group by label order by count desc`,
    ),
    all<Bar>(
      `select hour as label, count(distinct ${visitor}) as count
         from events where calendar_id = ?1 and kind != 'submit_view' and hour is not null
        group by hour`,
    ),
    all<Bar>(
      `select device as label, count(distinct ${visitor}) as count
         from events where calendar_id = ?1 and kind != 'submit_view'
        group by label order by count desc`,
    ),
    all<Bar>(
      `select country as label, count(distinct ${visitor}) as count
         from events where calendar_id = ?1 and kind != 'submit_view' and country != ''
        group by label order by count desc limit 6`,
    ),
  ]);

  const perHour = new Map(hours.map((h) => [Number(h.label), h.count]));
  return {
    ...totals[0],
    byDate,
    sources,
    days,
    playHow,
    hours: Array.from({ length: 24 }, (_, h) => ({ label: String(h), count: perHour.get(h) ?? 0 })),
    devices,
    countries,
  };
}
