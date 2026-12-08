-- Visits to the site that belong to no Calendar: for now, the home page.
-- Kept apart from `events`, whose rows always belong to a Calendar. Same
-- privacy rules: no cookie, no IP address, `visitor` hashed under the daily
-- salt in `salts`. Shown to Admins on /admin.
--
-- kind: view
--
-- Apply locally:  pnpm exec wrangler d1 migrations apply advent --local
-- Apply deployed: pnpm exec wrangler d1 migrations apply advent --remote

create table site_events (
  id integer primary key,
  at integer not null,
  kind text not null,
  source text not null default '',
  device text not null default '',
  country text not null default '',
  hour integer,
  visitor text not null default ''
);

create index site_events_at on site_events (at);
