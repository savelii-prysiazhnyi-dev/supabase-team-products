import {
  AuthError,
  PostgrestError,
  StorageApiError,
} from "@supabase/supabase-js";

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
    console.error(
      JSON.stringify({ level: "error", event: "request_failed", source }),
    );
  },
  signingFailed(failed: number) {
    console.warn(
      JSON.stringify({ level: "warn", event: "image_signing_failed", failed }),
    );
  },
  cleanupFinished(
    { purged, removed, skipped, failed }: {
      purged: number;
      removed: number;
      skipped: number;
      failed: number;
    },
  ) {
    console.log(
      JSON.stringify({
        level: failed ? "warn" : "info",
        event: "cleanup_finished",
        purged,
        removed,
        skipped,
        failed,
      }),
    );
  },
  cleanupDeferred() {
    console.warn(
      JSON.stringify({ level: "warn", event: "image_cleanup_deferred" }),
    );
  },
};
