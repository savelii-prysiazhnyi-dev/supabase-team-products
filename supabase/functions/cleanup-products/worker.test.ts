import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../_shared/database.types.ts";
import { handle } from "./handler.ts";
import { cleanup } from "./worker.ts";

Deno.test("only verified, unconsumed dispatches trigger work and the payload cannot select targets", async () => {
  const id = crypto.randomUUID();
  const token = "c".repeat(64);
  const signature = createHmac("sha256", token).update(id).digest("hex");
  let consumed = false;
  let runs = 0;
  const call = (value: string) =>
    handle(
      new Request("https://example.test", {
        method: "POST",
        headers: { "X-Cleanup-Id": id, "X-Cleanup-Signature": value },
        body: '{"cutoff":"2099-01-01","path":"untrusted"}',
      }),
      token,
      (...args) => {
        assert.equal(args.length, 0);
        runs++;
        return Promise.resolve({
          purged: 1,
          removed: 0,
          failed: 0,
          skipped: 0,
        });
      },
      (received) => {
        assert.equal(received, id);
        const accepted = !consumed;
        consumed = true;
        return Promise.resolve(accepted);
      },
    );
  assert.equal((await call("0".repeat(64))).status, 401);
  assert.equal(consumed, false);
  assert.equal((await call(signature)).status, 200);
  assert.equal((await call(signature)).status, 401);
  assert.equal(runs, 1);
});

for (
  const failure of [
    "denied",
    "timeout",
    "uncertain",
    "lost response",
    "database",
  ]
) {
  Deno.test(
    "retry after " + failure +
      " preserves the product until absence is confirmed",
    async () => {
      let present = true;
      let retry = false;
      let deleted = false;
      const path = "private/object.png";
      const id = crypto.randomUUID();
      const time = "2026-12-01T00:00:00Z";
      const cutoff = "2026-12-02T00:00:00Z";
      let deletes = 0;
      const client = createClient<Database>("https://local.test", "test", {
        auth: { autoRefreshToken: false, persistSession: false },
        db: { retry: false },
        global: {
          fetch: (url, init) => {
            const { pathname, searchParams } = new URL(String(url));
            if (pathname.endsWith("/cleanup_batch")) {
              return Promise.resolve(
                Response.json([{
                  queue: "products",
                  item_id: id,
                  image_path: path,
                  event_time: time,
                  cutoff,
                }]),
              );
            }
            if (pathname.endsWith("/product_image_exists")) {
              return Promise.resolve(Response.json(present));
            }
            assert.equal(init?.method, "DELETE");
            if (pathname.includes("/storage/")) {
              deletes++;
              if (!retry && failure === "denied") {
                return Promise.resolve(
                  Response.json({ message: "denied" }, { status: 403 }),
                );
              }
              if (!retry && failure === "timeout") {
                return Promise.reject(
                  new DOMException("timeout", "TimeoutError"),
                );
              }
              if (retry || failure !== "uncertain") present = false;
              if (!retry && failure === "lost response") {
                return Promise.reject(new Error("lost response"));
              }
              return Promise.resolve(Response.json([]));
            }
            assert.equal(pathname, "/rest/v1/products");
            assert.equal(searchParams.get("id"), "eq." + id);
            assert.equal(searchParams.get("status"), "eq.deleted");
            assert.deepEqual(searchParams.getAll("deleted_at"), [
              "eq." + time,
              "lt." + cutoff,
            ]);
            assert.equal(searchParams.get("image_path"), "eq." + path);
            assert.equal(present, false);
            if (!retry && failure === "database") {
              return Promise.resolve(
                Response.json({ message: "busy" }, { status: 503 }),
              );
            }
            deleted = true;
            return Promise.resolve(Response.json([{ id }]));
          },
        },
      });
      const run = () => cleanup(() => client);
      assert.equal((await run()).failed, 1);
      assert.equal(deleted, false);
      const expected = present ? 2 : 1;
      retry = true;
      assert.equal((await run()).purged, 1);
      assert.equal(deleted, true);
      assert.equal(deletes, expected);
    },
  );
}
