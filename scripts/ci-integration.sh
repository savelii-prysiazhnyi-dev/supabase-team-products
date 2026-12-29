#!/usr/bin/env bash
set -euo pipefail

# These integration fixtures are intended for isolated GitHub-hosted runners.
if [[ "${GITHUB_ACTIONS:-}" != true || "${RUNNER_ENVIRONMENT:-}" != github-hosted ]]; then
  echo 'Run the CI integration script on a GitHub-hosted disposable runner.' >&2
  exit 1
fi

mode=${1:-}
case "$mode" in
  application|cleanup) ;;
  *) echo 'Expected application or cleanup mode.' >&2; exit 1 ;;
esac

export SUPABASE_TELEMETRY_DISABLED=1
export CLEANUP_TOKEN="$(openssl rand -hex 32)"
echo "::add-mask::$CLEANUP_TOKEN"

work=$(mktemp -d "$RUNNER_TEMP/teamproducts-ci.XXXXXX")
edge_pid=
vite_pid=
cleanup() {
  if [[ -n "$vite_pid" ]]; then kill "$vite_pid" 2>/dev/null || true; fi
  if [[ -n "$edge_pid" ]]; then kill "$edge_pid" 2>/dev/null || true; fi
  pnpm exec supabase stop --no-backup > "$work/stop.log" 2>&1 || true
  rm -rf "$work"
}
trap cleanup EXIT

if [[ "$mode" == cleanup ]]; then
  # The cleanup fixture asserts this project name and API port. Its runner
  # has no application test stack or developer data.
  python3 - <<'PY'
from pathlib import Path
import re
path = Path('supabase/config.jsonc')
config = path.read_text().replace('"project_id": "supabase-test-task"', '"project_id": "teamproducts-phase6"')
config = re.sub(r'\b543\d{2}\b', lambda match: str(int(match[0]) + 2000), config)
config = config.replace('"inspector_port": 8083', '"inspector_port": 8283')
path.write_text(config)
PY
fi

# The pinned CLI sometimes fails to copy the main Edge entrypoint during
# start, so serve the functions separately after starting the database.
if ! pnpm exec supabase start -x edge-runtime > "$work/start.log" 2>&1; then
  echo 'Local Supabase startup failed.' >&2
  exit 1
fi
pnpm exec supabase seed buckets

if [[ "$mode" == application ]]; then
  sh scripts/private-realtime.sh
  pnpm exec supabase test db
  pnpm exec supabase db advisors --fail-on error
  pnpm exec supabase gen types --schema public > "$work/database.types.ts"
  deno fmt "$work/database.types.ts"
  diff -u supabase/functions/_shared/database.types.ts "$work/database.types.ts"
else
  # This key is generated exclusively for the empty CI database. Pass values
  # via stdin so no reusable credential appears in the command output.
  {
    printf "select vault.create_secret('http://kong:8000/functions/v1/cleanup-products', 'cleanup_url');\n"
    printf "select vault.create_secret('%s', 'cleanup_token');\n" "$CLEANUP_TOKEN"
  } | docker exec -i supabase_db_teamproducts-phase6 psql -X -q -U postgres -v ON_ERROR_STOP=1 >/dev/null
fi

# Read local keys in memory and never echo the full CLI status.
readarray -t config < <(pnpm exec supabase status -o env | node -e '
const values = Object.fromEntries(require("node:fs").readFileSync(0, "utf8").split("\n").filter(line => line.includes("=")).map(line => {
  const index = line.indexOf("=");
  return [line.slice(0, index), line.slice(index + 1).replace(/^"|"$/g, "")];
}));
console.log(values.API_URL ?? "");
console.log(values.PUBLISHABLE_KEY ?? values.ANON_KEY ?? "");
console.log(values.ANON_KEY ?? "");
console.log(values.SERVICE_ROLE_KEY ?? "");
')
export VITE_SUPABASE_URL="${config[0]:?Missing local API URL}"
export VITE_SUPABASE_PUBLISHABLE_KEY="${config[1]:?Missing local publishable key}"
anon="${config[2]:?Missing local anonymous key}"
admin="${config[3]:?Missing local service role key}"
for value in "$VITE_SUPABASE_PUBLISHABLE_KEY" "$anon" "$admin"; do
  echo "::add-mask::$value"
done

pnpm exec supabase functions serve > "$work/functions.log" 2>&1 &
edge_pid=$!
wait_for() {
  local label=$1
  shift
  for attempt in {1..90}; do
    if "$@" > /dev/null 2>&1; then return 0; fi
    sleep 2
  done
  echo "$label did not become ready." >&2
  return 1
}
wait_for 'Edge API' curl --fail --silent --max-time 4 \
  -H "apikey: $anon" -H "Authorization: Bearer $anon" \
  "$VITE_SUPABASE_URL/functions/v1/api/health"

if [[ "$mode" == cleanup ]]; then
  node tests/e2e/cleanup-gateway.mjs
else
  pnpm --dir client dev > "$work/vite.log" 2>&1 &
  vite_pid=$!
  wait_for 'Vite' curl --fail --silent --max-time 4 http://localhost:5173
  pnpm run test:gateway
  pnpm run test:products
  pnpm run test:presence
  pnpm run test:e2e
  pnpm run test:products:e2e
fi
