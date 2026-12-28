# TeamProducts

The development screen checks whether a React client can reach a Hono Edge Function through the local Supabase gateway. A successful check returns HTTP 200 with `{"status":"ok"}`. The endpoint checks function availability only.

## Local setup

Use Node.js 22.22.2, pnpm 12.3.4, Deno 2.9.10 and a running Docker engine. The root and client packages have independent lockfiles. The root package pins Supabase CLI 3.8.0. Docker runs the local gateway, database, Edge runtime and supporting services.

From the repository root, start Docker Desktop or your local engine, then run

```sh
docker info
pnpm install --frozen-lockfile
pnpm exec supabase start
pnpm exec supabase status
pnpm exec supabase functions serve --no-verify-jwt
```

The final command serves all local functions. Use this flag only for the current public health check. Remove it before adding authenticated routes. Keep the terminal open and keep CLI credentials private.

In another terminal, run

```sh
cd client
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm dev
```

Open [TeamProducts](http://localhost:5173). The local client origin is fixed. The example sets `VITE_SUPABASE_URL` to `http://127.0.0.1:54321`. Adjust it to match the CLI output if needed. Leave `VITE_SUPABASE_PUBLISHABLE_KEY` blank for this check. Restart Vite after changing configuration.

The browser requests [the health endpoint](http://127.0.0.1:54321/functions/v1/api/health). Local [Studio](http://127.0.0.1:54323) and [Mailpit](http://127.0.0.1:54324) are also available. If the screen says **Unavailable**, check the stack and function terminal, then choose **Retry**.

## Verification

Run `pnpm check` from `client/` for formatting, lint, type checking, tests and the production build. Run these commands from `supabase/functions/` for the API and shared code.

```sh
deno fmt --check .
deno lint .
deno check .
deno test
```

To exercise recovery, stop the function command with Ctrl+C, run `pnpm exec supabase stop` from the root and reload the browser. Start the stack and serve functions again, then choose **Retry**. To shut down, stop Vite and the function command with Ctrl+C and run `pnpm exec supabase stop`.

On a disposable local project only, run `pnpm exec supabase db reset` followed by `pnpm exec supabase migration list` from the root. Reset clears local database contents. The initial scaffold has an empty application migration history.
