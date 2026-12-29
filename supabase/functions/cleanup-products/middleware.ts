import { createHmac, timingSafeEqual } from "node:crypto";
import type { MiddlewareHandler } from "hono";
import { privilegedClient } from "../_shared/auth.ts";

async function consume(id: string) {
  const { data } = await privilegedClient(AbortSignal.timeout(5000))
    .rpc("consume_cleanup_dispatch", { dispatch_id: id }).throwOnError();
  return data === true;
}

export function requireScheduledDispatch(
  getToken = () => Deno.env.get("CLEANUP_TOKEN"),
  authorize = consume,
): MiddlewareHandler {
  return async (c, next) => {
    const token = getToken();
    if (!token || !/^[a-f0-9]{64}$/.test(token)) {
      return c.body(null, 503);
    }
    const id = c.req.header("X-Cleanup-Id") ?? "";
    const provided = c.req.header("X-Cleanup-Signature") ?? "";
    const encoder = new TextEncoder();
    if (
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
        .test(id) ||
      !/^[a-f0-9]{64}$/.test(provided) ||
      !timingSafeEqual(
        encoder.encode(createHmac("sha256", token).update(id).digest("hex")),
        encoder.encode(provided),
      )
    ) return c.body(null, 401);

    if (!await authorize(id)) return c.body(null, 401);
    await next();
  };
}
