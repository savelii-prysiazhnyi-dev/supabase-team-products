import assert from "node:assert/strict";
import { Hono } from "hono";
import { logger } from "./logger.ts";
import { errorHandler } from "./errors.ts";
import { signImages } from "../api/modules/products/images.ts";

Deno.test("logs omit raw errors, paths and signed tokens while preserving usable images", async () => {
  const logs: string[] = [];
  const { warn, error } = console;
  console.warn = console.error = (line: string) => logs.push(line);
  try {
    const app = new Hono().onError(errorHandler).get("/", () => {
      throw new Error("secret");
    });
    const res = await app.request("/?token=secret");
    assert.equal(res.status, 500);
    assert.ok(!(await res.text()).includes("secret"));
    const paths = ["secret", "other"];
    for (const mode of ["partial", "returned", "thrown"]) {
      const client = {
        storage: {
          from: () => ({
            createSignedUrls: () => {
              if (mode === "thrown") throw new Error("secret");
              if (mode === "returned") {
                return { error: { message: "secret" } };
              }
              return {
                data: [{ path: "secret", error: "secret" }, {
                  path: "other",
                  signedUrl:
                    "https://example.org/storage/v1/object?token=secret",
                }],
              };
            },
          }),
        },
      } as unknown as Parameters<typeof signImages>[0];
      assert.equal(
        (await signImages(client, paths)).size,
        mode === "partial" ? 1 : 0,
      );
    }
    assert.ok(!logs.join("").includes("secret"));
    assert.deepEqual(logs.map((line) => JSON.parse(line).failed), [
      undefined,
      1,
      2,
      2,
    ]);
  } finally {
    console.warn = warn;
    console.error = error;
  }
});

Deno.test("Pino records timestamps and forwards cleanup events with native severity", () => {
  const entries: { channel: string; record: Record<string, unknown> }[] = [];
  const { log, warn, error } = console;
  console.log = (line: string) =>
    entries.push({ channel: "info", record: JSON.parse(line) });
  console.warn = (line: string) =>
    entries.push({ channel: "warn", record: JSON.parse(line) });
  console.error = (line: string) =>
    entries.push({ channel: "error", record: JSON.parse(line) });
  try {
    logger.cleanupFinished({ purged: 1, removed: 2, skipped: 0, failed: 0 });
    logger.cleanupFinished({ purged: 0, removed: 0, skipped: 1, failed: 2 });
    logger.cleanupDeferred();
    logger.requestFailed(new Error("private details"));
    assert.deepEqual(
      entries.map((
        { channel, record },
      ) => [channel, record.level, record.event]),
      [
        ["info", "info", "cleanup_finished"],
        ["warn", "warn", "cleanup_finished"],
        ["warn", "warn", "image_cleanup_deferred"],
        ["error", "error", "request_failed"],
      ],
    );
    for (const { record } of entries) {
      assert.ok(
        typeof record.time === "string" &&
          Number.isFinite(Date.parse(record.time)),
      );
    }
    assert.equal(entries[0].record.removed, 2);
    assert.equal(entries[1].record.failed, 2);
    assert.ok(!JSON.stringify(entries).includes("private details"));
  } finally {
    console.log = log;
    console.warn = warn;
    console.error = error;
  }
});
