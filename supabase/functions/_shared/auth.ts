import { createClient } from "@supabase/supabase-js";
import type { MiddlewareHandler } from "hono";
import { ApiError } from "./errors.ts";
import type { Database } from "./database.types.ts";

export function callerClient(token: string) {
  return createClient<Database>(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
}

export function privilegedClient(signal?: AbortSignal) {
  return createClient<Database>(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    {
      global: signal
        ? { fetch: (url, init) => fetch(url, { ...init, signal }) }
        : undefined,
      db: signal ? { retry: false } : undefined,
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
}

export type AuthEnv = {
  Variables: { client: ReturnType<typeof callerClient>; userId: string };
};

export const requireVerifiedUser: MiddlewareHandler<AuthEnv> = async (
  c,
  next,
) => {
  const token = c.req.header("Authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) {
    throw new ApiError(401, "UNAUTHORIZED", "Sign in to continue.");
  }
  const client = callerClient(token);
  const { data, error } = await client.auth.getUser(token);
  if (error) throw error;
  if (
    !data.user || !data.user.email_confirmed_at ||
    data.user.is_anonymous
  ) {
    throw new ApiError(401, "UNAUTHORIZED", "A verified session is required.");
  }
  c.set("client", client);
  c.set("userId", data.user.id);
  await next();
};
