// @ts-types="npm:pino@10.4.0"
import pino from "pino";
import {
  AuthError,
  PostgrestError,
  StorageApiError,
} from "@supabase/supabase-js";

// Use Pino's portable build to avoid Node transports and system permissions.
// Forward Pino's structured records to Supabase's native severity channels.
const log = pino({
  timestamp: pino.stdTimeFunctions.isoTime,
  browser: {
    formatters: {
      level: (label) => ({ level: label }),
    },
    write: {
      info: (record) => console.log(JSON.stringify(record)),
      warn: (record) => console.warn(JSON.stringify(record)),
      error: (record) => console.error(JSON.stringify(record)),
    },
  },
});

// Emit only fixed event names, categories and counts. SDK errors can carry
// signed URLs, credentials or request bodies even in their message fields.
export const logger = {
  requestFailed(error: unknown) {
    const source = error instanceof AuthError
      ? "auth"
      : error instanceof PostgrestError
      ? "database"
      : error instanceof StorageApiError
      ? "storage"
      : "internal";
    log.error({ event: "request_failed", source });
  },
  signingFailed(failed: number) {
    log.warn({ event: "image_signing_failed", failed });
  },
  cleanupFinished(
    { purged, removed, skipped, failed }: {
      purged: number;
      removed: number;
      skipped: number;
      failed: number;
    },
  ) {
    log[failed ? "warn" : "info"]({
      event: "cleanup_finished",
      purged,
      removed,
      skipped,
      failed,
    });
  },
  cleanupBacklog(products: number, objects: number) {
    log.warn({ event: "cleanup_batch_full", products, objects });
  },
  cleanupDeferred() {
    log.warn({ event: "image_cleanup_deferred" });
  },
};
