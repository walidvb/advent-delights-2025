-- Built-in analytics: what viewers do on a Calendar, shown to its Curator on
-- the dashboard. No cookies and no IP address: `visitor` is a hash of IP and
-- user agent salted with a key that changes every day (see `salts`), so it
-- counts unique visitors within a date and cannot follow anyone across dates.
--
-- kind:    view | submit_view | open | play | variant | outbound
-- day:     the Day, for open, play and outbound
-- variant: the Variant played, opened, or switched to
-- detail:  for play, how it started (click | open | skip | auto);
--          for outbound, the link's host
-- source:  where the visit came from (instagram, facebook, google, a host, direct…)
-- hour:    the viewer's own local hour, 0–23
--
-- Apply locally:  pnpm exec wrangler d1 migrations apply advent --local
-- Apply deployed: pnpm exec wrangler d1 migrations apply advent --remote

create table events (
  id integer primary key,
  calendar_id text not null references calendars (id),
  at integer not null,
  kind text not null,
  day integer,
  variant text,
  detail text not null default '',
  source text not null default '',
  device text not null default '',
  country text not null default '',
  hour integer,
  visitor text not null default ''
);

create index events_calendar on events (calendar_id, kind, at);

-- One random salt per UTC date. Rows for past dates are deleted as soon as a
-- new one is made, so yesterday's visitor hashes can no longer be recomputed.
create table salts (
  date text primary key,
  salt text not null
);
