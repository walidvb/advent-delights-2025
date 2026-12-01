-- A Curator can give their Calendar a logo, shown in its header in place of
-- the name. Stored as the bucket object key, served under `/cover/` like any
-- other upload. Empty means none: the name is shown instead.
--
-- Apply locally:  pnpm exec wrangler d1 migrations apply advent --local
-- Apply deployed: pnpm exec wrangler d1 migrations apply advent --remote

alter table calendars add column logo_key text not null default '';
