# TeamProducts

TeamProducts supports verified email accounts, Google sign-in, password recovery and transactional team onboarding. Teammates can create and edit shared product drafts, upload private images and resolve conflicting saves. The workspace also shows team members and the invite code.

## Local setup

Use Node.js 22.22.2, pnpm 12.3.4, Deno 2.9.10 and a running Docker engine. The root and client packages have independent lockfiles. The root package pins Supabase CLI 3.8.0. Docker runs the local gateway, database, Edge runtime and supporting services.

From the repository root, start Docker Desktop or your local engine, then run

```sh
docker info
pnpm install --frozen-lockfile
pnpm exec supabase start
pnpm exec supabase status
pnpm exec supabase migration up
pnpm exec supabase seed buckets
sh scripts/private-realtime.sh
pnpm exec supabase functions serve
```

The final command serves all local functions with gateway authentication enabled. Keep the terminal open and keep CLI credentials private.

In another terminal, run

```sh
cd client
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm dev
```

Open [TeamProducts](http://localhost:5173). The local client origin is fixed. The example sets `VITE_SUPABASE_URL` to `http://127.0.0.1:54321`. Adjust it to match the CLI output if needed. Set `VITE_SUPABASE_PUBLISHABLE_KEY` to the public publishable key reported by the local CLI. Restart Vite after changing configuration.

Register and open the email confirmation link in Mailpit. Local [Studio](http://127.0.0.1:54323) and [Mailpit](http://127.0.0.1:54324) are also available. If membership loading fails, check the stack and function terminal, then choose **Retry**.

## Private team presence

Run `sh scripts/private-realtime.sh` after each local Realtime container start or restart. The pinned Docker stack seeds public access on startup. The script targets only this project's local containers, enables private-only channels and refreshes the tenant cache. For hosted projects disable **Allow public access** in [Realtime settings](https://supabase.com/docs/guides/realtime/authorization).

The workspace subscribes to private `team:<team UUID>` Presence even when the drawer is closed. Profile IDs are display hints. The membership API supplies the roster and database policies enforce access. Open a second tab, close one tab and then sign out in the last one to check the online count from a teammate's window.

## Try shared drafts

1. Register with a test address and a password of at least eight characters. Open the confirmation link from Mailpit in the same browser session. Create a team and copy its code.
2. Register a second user in a private window and join with that code. Open confirmation links in the matching window.
3. Choose **Create product**, enter a title and description and optionally add one still JPEG, PNG or WebP up to 2 MiB. Save the draft. Use the refresh button in the other window to see it.
4. Expand the same row in both windows. Edit in both before saving either one. The second save should preserve the local edits and offer **Reload latest**. Try adding, replacing and removing an image.

The catalog uses server-side pages of 10, 20 or 50 rows, newest first. Product changes refresh on local saves, window focus or manual refresh. Search titles and descriptions, combine status, creator and local creation dates, or reverse the Created sort. Publish a saved draft to lock its content. Delete a draft or active product, then include Deleted in the status filter to see it. Cleanup runs daily at 03:00 UTC once the schedule is enabled.

## Client structure

The React Router guards in `client/src/app/` handle session restoration, password recovery and team membership. Each signed-in user gets a separate TanStack Query cache. Auth pages use Supabase Auth directly. Team and product operations use the Axios client in `client/src/lib/api.ts` and validate responses with Zod. Forms use React Hook Form with the feature schemas.

Feature pages, components, hooks, API calls, schemas and standalone domain types live in `client/src/features/`. Shared layouts and UI primitives live in `components/`, app-wide screens in `pages/`, and general hooks in `hooks/`. The catalog uses `useCatalogFilters` for URL filters and pagination and `ProductTable` for expandable rows. Frontend database types come from `src/types/database.ts`, which re-exports the generated Supabase types. Schema-derived types stay beside their Zod schemas.

## API errors and validation

Team join permits five failed attempts per verified user in a 60-second window. Subsequent attempts receive HTTP 429 and a `Retry-After` header until the window expires. Team and product requests are limited to 64 KiB.

Team routes use `validateJson` from `supabase/functions/_shared/validation.ts` for JSON bodies. Use `validate` for already parsed values such as query parameters. Both return the normalized Zod output and reject invalid input with HTTP 400.

The Hono `errorHandler` in `_shared/errors.ts` returns `{ code, message, fields?, retryAfter? }`. Field errors map names to arrays of messages. Throw `ApiError` only with client-safe text. Use `.throwOnError()` on database queries or wrap returned RPC errors in `PostgrestError` after handling operation-specific retries. Unknown failures return a generic 500.

The shared Edge logger uses Pino 10.4.0 with its portable browser build. It emits JSON records with ISO timestamps and severity labels through the native Supabase logging channels. Events cover image signing, deferred cleanup, cleanup completion and HTTP 500 errors. Only controlled event names, categories and counts are recorded. Keep request data and SDK messages out of logs.

## Draft API and Storage

Under `/functions/v1/api`, use `GET /products?page=1&pageSize=20` for the team page and `GET /products/:id` for a single product. Both require a verified user with a team. The list returns `items` and `total`.

Combine web search `q` (up to 200 characters), comma-separated `status` (default `draft,active`), `creator` (profile UUID), UTC `from` (inclusive) and `before` (exclusive) with `sort=newest` or `sort=oldest`. Both timestamp and ID reverse together.

- `POST /products/:id/publish` and `POST /products/:id/delete` accept JSON with a numeric `expectedVersion`. Publish locks drafts. Delete marks drafts or active products as deleted and records the database time.

- `POST /products` takes multipart `id` (UUID), `title` (1–100 characters), `description` (1–2,000 characters) and optional `imagePath`. Reuse the same UUID after a timeout. The original creator gets the saved row on retry.
- `PATCH /products/:id` takes multipart `expectedVersion` and at least one changed field. Omit image fields to preserve an image, send `imagePath` to replace it or `removeImage=true` to clear it. A stale version returns 409. Missing and inaccessible IDs return 404.
- Supabase Storage uses the private `product-images` bucket configured in `supabase/config.jsonc`. For hosted setup, provision the same private bucket with a 2 MiB limit and the same three allowed MIME types. Keep privileged credentials in the Edge runtime.
- The database stores immutable object paths. The API returns signed paths relative to the Supabase URL, valid for ten minutes. Anyone with a signed link can use it until expiry. Failed removals are retried by the maintenance sweep.

## Editor setup

Install the Deno CLI on your PATH and the [Deno extension for VS Code](https://marketplace.visualstudio.com/items?itemName=denoland.vscode-deno) if using VS Code. Open the repository root. Set `deno.enablePaths` to `["./supabase/functions"]` and `deno.config` to `"./supabase/functions/deno.json"` in workspace settings. The client continues to use the standard TypeScript language server. Reload the editor after installing the extension.

## Verification

Run `pnpm check` from `client/` for formatting, lint, type checking, tests and the production build. Run these commands from `supabase/functions/` for the API and shared code.

```sh
deno fmt --check .
deno lint .
deno check .
deno test
```

To exercise the membership retry screen while signed in, stop the function command with Ctrl+C, run `pnpm exec supabase stop` from the root and reload the browser. Start the stack and serve functions again, then choose **Retry**. To shut down, stop Vite and the function command with Ctrl+C and run `pnpm exec supabase stop`.

On a disposable local project only, run `pnpm exec supabase db reset` followed by `pnpm exec supabase migration list` from the root. Reset clears local database contents. The migrations create teams, profiles, products, access policies and onboarding RPCs.

## Google sign-in

Create a Google web OAuth client with the authorized redirect URI `http://127.0.0.1:54321/auth/v1/callback`. Set the server-side environment variables `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`, enable the Google provider in the local Supabase configuration, then restart the stack. The Google app callback is `http://localhost:5173/auth/callback`. Email confirmation uses `/auth/verify` and password recovery uses `/reset-password`. Allow all three exact app URLs in hosted Auth settings. Keep the provider secret out of the frontend.

## Phase 2 integration checks

With the local stack running, run `pnpm exec supabase test db` and
`pnpm run test:gateway` from the root. To run the browser journey, install
Chromium with `pnpm exec playwright install chromium`, start Vite with its
local public configuration, then run `pnpm run test:e2e`. The browser test
uses Mailpit and creates unique local test accounts. It verifies the mobile roster toggle and cleans up its verified accounts.


## Product integration checks

After starting Supabase, serving functions and starting Vite, run the following from the repository root with Chromium installed.

```sh
pnpm run test:products
pnpm run test:presence
pnpm run test:products:e2e
```

These tests use local fixture teams and remove their Storage objects, products and accounts on completion. The gateway suite exercises authorization, pagination, duplicate creates, image replacement and competing updates, filtered counts and versioned transitions. The presence suite uses the installed client SDK and checks private topic isolation and public access denial. The browser suite covers three isolated users, a lost create response, dirty edits, conflicts, mobile editing and the tablet roster. It also exercises publication, soft deletion, filters, multi-tab presence and reconnects.

Request a fresh upload path with `POST /products/:id/uploads` and JSON `{"extension":"png"}` (also jpg or webp). Upload the file directly to the private product-images bucket using Supabase JS and the authenticated session, with upsert disabled. Submit only the path with the product metadata. Storage enforces the 2 MiB and MIME restrictions. The client checks size and MIME, and the server does not decode image bytes. The product transaction consumes the uploader's ticket. Retirement revokes the ticket before checking references. Tickets expire after 24 hours for both upload and attachment. Each user is limited to 10 outstanding reservations and 25 issued paths per UTC day. Each team is limited to 25 outstanding reservations and 100 issued paths per UTC day. Failed or abandoned uploads are eligible for the orphan sweep after 24 hours.

## Scheduled cleanup

The `cleanup-products` Edge Function uses Hono. Its entry point serves the app, scheduled dispatch authentication runs in `middleware.ts`, and `service.ts` performs the bounded cleanup. It shares the API error handler factory and Pino logger.

The migration installs a paused daily job named `cleanup-products` at 03:00 UTC. The worker permanently deletes products strictly older than 14 days from deletion and unreferenced objects older than 24 hours. Each invocation processes up to 25 products and 25 objects, with five concurrent operations and a four-second deadline per item. A persistent cursor advances past failed items and wraps for retries. Large backlogs can take multiple invocations. A `cleanup_batch_full` warning records saturated queues. Monitor repeated full batches and Storage growth, and schedule additional authorized maintenance invocations if needed.

Generate a random 32-byte hex signing key and configure it as the Edge runtime secret `CLEANUP_TOKEN` and Vault secret `cleanup_token`. Configure Vault `cleanup_url` with the full worker URL (locally `http://kong:8000/functions/v1/cleanup-products`). Set the runtime key in the shell before serving locally. The API continues to work if the cleanup key is absent, and the worker returns 503. In production provide the key using the hosted secrets manager. Keep both copies private.

From a privileged SQL session, invoke the worker manually with `select private.invoke_product_cleanup();`. Check the returned request ID in `net._http_response` for HTTP status and aggregate counts. Cron dispatch success alone does not establish worker completion. A 503 response indicates retryable work or configuration failure. After a successful smoke test, enable the schedule:

```sql
select cron.alter_job(jobid, active := true)
from cron.job where jobname = 'cleanup-products';
```

To pause, set `active := false`. To rotate the key, pause the job, update Vault and the runtime secret, verify a manual request, then resume. The worker authenticates a signed one-use dispatch ID that expires after 60 seconds. Logs contain only aggregate counts.

Run the cleanup gateway test on an empty disposable local stack named `teamproducts-phase6` with API port 56321, separate database and service ports, configured Vault secrets and the paused job. Copy the repository configuration, migrations, functions and tests to that stack, serve its functions, then execute `node tests/e2e/cleanup-gateway.mjs` from its root. The test temporarily accelerates Cron and restores the paused daily schedule.

## Hosted deployment

The GitHub `CI` workflow checks the client, Deno functions, database migrations, generated types, integration journeys and scheduled cleanup on separate disposable runners. It runs on pull requests and pushes to `master` or `staging`. Require successful CI before merging to the release branch where repository protection supports it.

Connect the repository from Supabase Project Settings > Integrations > GitHub Integration. Set the working directory to `.` (the directory containing `supabase/`), select `master` as the production branch and enable Deploy to production. Supabase deploys pending database migrations, declared Storage buckets and both functions (`api` and `cleanup-products`) on branch updates. Use a separate hosted staging project linked to the `staging` branch if needed. Leave automatic preview branching disabled unless using a plan that supports it. GitHub Actions does not need deployment credentials.

Configure email confirmation, Google OAuth, SMTP, private Realtime, and the three exact Auth callback URLs described above in each hosted project. Confirm the private `product-images` bucket has the 2 MiB limit and allowed MIME types after deployment. Configure `APP_ORIGINS` directly in each project's Edge Function secrets with comma-separated exact HTTPS origins without paths or trailing slashes. Leave it unset for local Vite development, which uses `http://localhost:5173`.

Store a randomly generated 64-character lowercase hex `CLEANUP_TOKEN` in Edge Function secrets and the same value as `cleanup_token` in Vault. Set Vault `cleanup_url` to the full hosted cleanup endpoint. The API uses the runtime's default Supabase keys, with legacy keys supported for older local stacks. Cron remains paused until an operator verifies a hosted cleanup invocation. Keep hosted Auth, Realtime and secrets configured in each project dashboard.

Import the GitHub repository in Vercel and use `client/` as the root directory, Vite as the framework and `master` as the production branch. The tracked `client/vercel.json` defines the SPA route fallback, build commands and security headers. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the Production environment using the production project, and for the Preview environment using staging when one is configured. Add the stable Vercel origins to the matching Supabase Auth redirect allowlists and `APP_ORIGINS`. Use the stable preview branch URL for staged authentication and exact origins.

Supabase and Vercel deploy independently when their connected branches receive Git pushes. For the first release, verify the hosted backend before sharing the Vercel URL. Keep schema/API changes compatible with independently deployed frontend versions, monitor both deployment statuses and run the hosted smoke checks before activating Cron.
