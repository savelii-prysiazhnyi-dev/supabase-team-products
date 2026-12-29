import type { MiddlewareHandler } from "hono";
import { cors } from "hono/cors";
import { ApiError } from "./errors.ts";

export function createCors(
  config = "http://localhost:5173",
): MiddlewareHandler {
  const origins = config.split(",").map((value) => value.trim());
  for (const origin of origins) {
    const url = URL.parse(origin);
    if (
      !url || url.origin !== origin ||
      (url.protocol !== "https:" && origin !== "http://localhost:5173")
    ) {
      throw new Error(
        "APP_ORIGINS must contain exact HTTPS origins or the local Vite origin.",
      );
    }
  }
  const corsHeaders = cors({
    origin: origins,
    allowMethods: ["GET", "POST", "PATCH", "OPTIONS"],
    exposeHeaders: ["Retry-After"],
    allowHeaders: ["Content-Type", "Authorization", "apikey", "x-client-info"],
  });

  return async (c, next) => {
    // The local gateway answers preflight and rewrites CORS headers to "*".
    const origin = c.req.header("Origin");
    if (origin && !origins.includes(origin)) {
      throw new ApiError(403, "ORIGIN_DENIED", "Origin not allowed");
    }
    return await corsHeaders(c, next);
  };
}
