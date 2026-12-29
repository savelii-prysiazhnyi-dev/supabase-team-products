import { createHmac, timingSafeEqual } from "node:crypto";
import { privilegedClient } from "../_shared/auth.ts";
import { logger } from "../_shared/logger.ts";
import { cleanup } from "./worker.ts";

async function consume(id: string) {
  const { data } = await privilegedClient(AbortSignal.timeout(5000))
    .rpc("consume_cleanup_dispatch", { dispatch_id: id }).throwOnError();
  return data === true;
}

export async function handle(
  request: Request,
  token: string | undefined,
  run = cleanup,
  authorize = consume,
) {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    return new Response(null, { status: 503 });
  }
  const id = request.headers.get("X-Cleanup-Id") ?? "";
  const provided = request.headers.get("X-Cleanup-Signature") ?? "";
  const encoder = new TextEncoder();
  if (
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
      .test(id) ||
    !/^[a-f0-9]{64}$/.test(provided) ||
    !timingSafeEqual(
      encoder.encode(createHmac("sha256", token).update(id).digest("hex")),
      encoder.encode(provided),
    )
  ) return new Response(null, { status: 401 });
  // This endpoint has no user-selectable parameters. Ignore the entire body.
  try {
    if (!await authorize(id)) return new Response(null, { status: 401 });
    const counts = await run();
    logger.cleanupFinished(counts);
    return Response.json(counts, { status: counts.failed ? 503 : 200 });
  } catch (error) {
    logger.requestFailed(error);
    return Response.json({ code: "CLEANUP_FAILED" }, { status: 503 });
  }
}
