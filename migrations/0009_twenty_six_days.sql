-- From 2026 a Calendar runs from the 29th of November to the 24th of December:
-- twenty-six Days instead of twenty-five. A Day is still a position, not a
-- date, so no existing Submission is renumbered — only the check on `day` is
-- widened. SQLite cannot alter a check, so the table is rebuilt.
--
-- Negative Days are allowed for one reason: a Curator moving a Submission onto
-- a claimed Day parks the displaced one on a negative Day inside the move's
-- transaction, so the unique index on (calendar_id, day) holds at every step
-- even when two Submissions swap. No negative Day outlives that transaction.
--
-- Columns are listed explicitly: any stray column a database picked up outside
-- these migrations is dropped, and nothing reads one.
--
-- Apply locally:  pnpm exec wrangler d1 migrations apply advent --local
-- Apply deployed: pnpm exec wrangler d1 migrations apply advent --remote

-- `tracks` references `submissions`, so it is set aside and rebuilt too:
-- dropping a parent with children still in place counts as a violation that a
-- deferred check never takes back, even once the new parent has every id.
pragma defer_foreign_keys = true;

create table tracks_old as select * from tracks;
drop table tracks;

create table submissions_new (
  id text primary key,
  calendar_id text not null references calendars (id),
  day integer not null check (day between 1 and 26 or day between -26 and -1),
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
