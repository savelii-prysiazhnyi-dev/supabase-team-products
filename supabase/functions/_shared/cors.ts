import type { MiddlewareHandler } from "hono";
import { cors } from "hono/cors";

const clientOrigin = "http://localhost:5173";
const corsHeaders = cors({
  origin: clientOrigin,
  allowMethods: ["GET", "POST", "OPTIONS"],
  allowHeaders: ["Content-Type", "Authorization", "apikey", "x-client-info"],
});

export const localCors: MiddlewareHandler = async (c, next) => {
  // The local gateway answers preflight and rewrites CORS headers to "*".
  const origin = c.req.header("Origin");
  if (origin && origin !== clientOrigin) {
    return c.json(
      { code: "ORIGIN_DENIED", message: "Origin not allowed" },
      403,
    );
  }
  return await corsHeaders(c, next);
};
