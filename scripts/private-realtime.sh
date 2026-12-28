#!/bin/sh
set -eu
# The local CLI has no private-only setting in config.jsonc. Scope this
# development override to this project's local tenant and reload its cache.
db=supabase_db_supabase-test-task
realtime=supabase_realtime_supabase-test-task
docker exec "$db" psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -c "
  update _realtime.tenants set private_only = true
  where external_id = 'realtime-dev' and not private_only;"
docker exec "$db" psql -U supabase_admin -d postgres -Atc "
  select private_only from _realtime.tenants where external_id = 'realtime-dev';" | grep -qx t
docker exec "$realtime" bin/realtime rpc 'Realtime.Tenants.Cache.invalidate_tenant_cache("realtime-dev")'
