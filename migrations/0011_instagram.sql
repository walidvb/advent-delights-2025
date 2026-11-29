-- A Contributor can give their Instagram as well as, or instead of, a link to
-- themselves. Stored as the bare handle — no @, no URL — so it is read back the
-- same however it was typed. Empty means none was given.
--
-- Apply locally:  pnpm exec wrangler d1 migrations apply advent --local
-- Apply deployed: pnpm exec wrangler d1 migrations apply advent --remote

alter table submissions add column instagram text not null default '';
