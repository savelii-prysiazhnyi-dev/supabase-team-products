import type { MiddlewareHandler } from "hono";
import { cors } from "hono/cors";
import { ApiError } from "./errors.ts";

const clientOrigin = "http://localhost:5173";
const corsHeaders = cors({
  origin: clientOrigin,
  allowMethods: ["GET", "POST", "PATCH", "OPTIONS"],
  exposeHeaders: ["Retry-After"],
  allowHeaders: ["Content-Type", "Authorization", "apikey", "x-client-info"],
});

export const localCors: MiddlewareHandler = async (c, next) => {
  // The local gateway answers preflight and rewrites CORS headers to "*".
  const origin = c.req.header("Origin");
  if (origin && origin !== clientOrigin) {
    throw new ApiError(403, "ORIGIN_DENIED", "Origin not allowed");
  }
  return await corsHeaders(c, next);
};
