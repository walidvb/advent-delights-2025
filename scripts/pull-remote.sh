#!/bin/sh
# Copies the deployed D1 database into .wrangler/remote-copy, the local state
# `pnpm dev:remote` reads. Run it as `pnpm pull:remote` when fresh data is
# wanted. Writes nothing to production, but D1's export briefly makes the
# database unavailable to queries, so don't run it casually. The normal local
# database is left alone.
set -e
cd "$(dirname "$0")/.."
pnpm exec wrangler d1 export advent --remote --output .wrangler/remote.sql
rm -rf .wrangler/remote-copy
pnpm exec wrangler d1 execute advent --local --persist-to .wrangler/remote-copy --file .wrangler/remote.sql
