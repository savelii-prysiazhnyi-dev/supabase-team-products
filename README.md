# TeamProducts

TeamProducts supports verified email accounts, Google sign-in, password recovery and transactional team onboarding. The workspace shows team members and the invite code.

## Local setup

Use Node.js 22.22.2, pnpm 12.3.4, Deno 2.9.10 and a running Docker engine. The root and client packages have independent lockfiles. The root package pins Supabase CLI 3.8.0. Docker runs the local gateway, database, Edge runtime and supporting services.

From the repository root, start Docker Desktop or your local engine, then run

```sh
docker info
pnpm install --frozen-lockfile
pnpm exec supabase start
pnpm exec supabase status
pnpm exec supabase migration up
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

## Client structure

The React Router guards in `client/src/app/` handle session restoration, password recovery and team membership. Each signed-in user gets a separate TanStack Query cache. Auth pages use Supabase Auth directly. Team operations use the Axios client in `client/src/lib/api.ts` and validate responses with Zod. Forms use React Hook Form with the feature schemas.

## API errors and validation

Team routes use `validateJson` from `supabase/functions/_shared/validation.ts` for JSON bodies. Use `validate` for already parsed values such as query parameters. Both return the normalized Zod output and reject invalid input with HTTP 400.

The Hono `errorHandler` in `_shared/errors.ts` returns `{ code, message, fields? }`. Field errors map names to arrays of messages. Throw `ApiError` only with client-safe text. Use `.throwOnError()` on database queries or wrap returned RPC errors in `PostgrestError` after handling operation-specific retries. Unknown failures return a generic 500.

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

On a disposable local project only, run `pnpm exec supabase db reset` followed by `pnpm exec supabase migration list` from the root. Reset clears local database contents. The team onboarding migration creates the teams, profiles, policies and onboarding RPCs.

## Google sign-in

Create a Google web OAuth client with the authorized redirect URI `http://127.0.0.1:54321/auth/v1/callback`. Set the server-side environment variables `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET`, enable the Google provider in the local Supabase configuration, then restart the stack. The app callback is `http://localhost:5173/auth/callback`. Keep the provider secret out of the frontend.

## Phase 2 integration checks

With the local stack running, run `pnpm exec supabase test db` and
`pnpm run test:gateway` from the root. To run the browser journey, install
Chromium with `pnpm exec playwright install chromium`, start Vite with its
local public configuration, then run `pnpm run test:e2e`. The browser test
uses Mailpit and creates unique local test accounts. It verifies the mobile roster toggle and cleans up its verified accounts.
