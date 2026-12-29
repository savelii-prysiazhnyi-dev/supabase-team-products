import { Hono } from "hono";
import { ApiError, createErrorHandler } from "../_shared/errors.ts";
import { logger } from "../_shared/logger.ts";
import { requireScheduledDispatch } from "./middleware.ts";
import { cleanup } from "./service.ts";

export function createCleanupApp(
  run = cleanup,
  getToken?: Parameters<typeof requireScheduledDispatch>[0],
  authorize?: Parameters<typeof requireScheduledDispatch>[1],
) {
  const app = new Hono({ strict: false }).basePath("/cleanup-products");

  // A scheduled invocation can only request a bounded maintenance run.
  // The request body cannot select a target or override the retention cutoff.
  app.post("/", requireScheduledDispatch(getToken, authorize), async (c) => {
    const counts = await run();
    logger.cleanupFinished(counts);
    return c.json(counts, counts.failed ? 503 : 200);
  });

  app.all("/", (c) => {
    c.header("Allow", "POST");
    return c.body(null, 405);
  });
  app.onError(
    createErrorHandler(() =>
      new ApiError(503, "CLEANUP_FAILED", "Cleanup could not complete.")
    ),
  );
  return app;
}

export const app = createCleanupApp();
