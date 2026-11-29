-- A Calendar starts either on Advent Sunday — the fourth Sunday before
-- Christmas — or on the 1st of December, and ends on the 24th either way.
-- Advent Sunday is the default, so every existing Calendar keeps the span it
-- already had: from 2026, Advent Sunday is the 29th of November, which is what
-- 0009 assumed. Calendars before 2026 ignore this and keep their twenty-five
-- December Days.
--
-- Advent Sunday moves between the 27th of November and the 3rd of December, so
-- a Calendar can have up to twenty-eight Days. The check on `day` widens again
-- to match, which means one more rebuild of `submissions` (and `tracks`, which
-- references it) — see 0009 for why both, and why negative Days.
--
-- Apply locally:  pnpm exec wrangler d1 migrations apply advent --local
-- Apply deployed: pnpm exec wrangler d1 migrations apply advent --remote

alter table calendars add column start_mode text not null default 'advent'
  check (start_mode in ('advent', 'december'));

pragma defer_foreign_keys = true;

create table tracks_old as select * from tracks;
drop table tracks;

create table submissions_new (
  id text primary key,
  calendar_id text not null references calendars (id),
  day integer not null check (day between 1 and 28 or day between -28 and -1),
  credited_to text not null,
  link text not null default '',
  email text not null default '',
  edit_token text not null unique,
  created_at integer not null
);

insert into submissions_new (id, calendar_id, day, credited_to, link, email, edit_token, created_at)
  select id, calendar_id, day, credited_to, link, email, edit_token, created_at from submissions;

drop table submissions;
alter table submissions_new rename to submissions;

create unique index submissions_calendar_day on submissions (calendar_id, day);

create table tracks (
  submission_id text not null references submissions (id),
  variant text not null,
  url text not null default '',
  title text not null default '',
  artist text not null default '',
  description text not null default '',
  buy_link text not null default '',
  cover_key text,
  cover_url text,
  provider_track_id text,
  stream_url text,
  stream_refreshed_at integer,
  primary key (submission_id, variant)
);

insert into tracks (submission_id, variant, url, title, artist, description, buy_link, cover_key,
                    cover_url, provider_track_id, stream_url, stream_refreshed_at)
  select submission_id, variant, url, title, artist, description, buy_link, cover_key,
         cover_url, provider_track_id, stream_url, stream_refreshed_at from tracks_old;

drop table tracks_old;
