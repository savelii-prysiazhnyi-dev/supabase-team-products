import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { createCleanupApp } from "./app.ts";

const endpoint = "/cleanup-products";
const token = "c".repeat(64);
const id = crypto.randomUUID();
const signature = createHmac("sha256", token).update(id).digest("hex");
const counts = { purged: 1, removed: 0, skipped: 0, failed: 0 };

function signedRequest() {
  return {
    method: "POST",
    headers: { "X-Cleanup-Id": id, "X-Cleanup-Signature": signature },
    body: '{"cutoff":"2099-01-01","path":"untrusted"}',
  };
}

Deno.test("only verified, unconsumed dispatches trigger work and the payload cannot select targets", async () => {
  let consumed = false;
  let runs = 0;
  const app = createCleanupApp(
    (...args) => {
      assert.equal(args.length, 0);
      runs++;
      return Promise.resolve(counts);
    },
    () => token,
    (received) => {
      assert.equal(received, id);
      const accepted = !consumed;
      consumed = true;
      return Promise.resolve(accepted);
    },
  );
  assert.equal((await app.request(endpoint, { method: "POST" })).status, 401);
  const invalid = signedRequest();
  invalid.headers["X-Cleanup-Signature"] = "0".repeat(64);
  assert.equal((await app.request(endpoint, invalid)).status, 401);
  assert.equal(consumed, false);
  const result = await app.request(endpoint, signedRequest());
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), counts);
  assert.equal((await app.request(endpoint, signedRequest())).status, 401);
  assert.equal(runs, 1);
});

Deno.test("only the scheduled POST route runs authentication", async () => {
  const app = createCleanupApp(
    () => assert.fail("Unexpected cleanup"),
    () => assert.fail("Unexpected credential lookup"),
  );
  const result = await app.request(endpoint);
  assert.equal(result.status, 405);
  assert.equal(result.headers.get("Allow"), "POST");
  assert.equal(
    (await app.request(endpoint + "/unknown", signedRequest())).status,
    404,
  );
});

Deno.test("missing or malformed signing keys disable the endpoint", async () => {
  for (const key of [undefined, "", "invalid"]) {
    const app = createCleanupApp(
      () => assert.fail("Unexpected cleanup"),
      () => key,
      () => assert.fail("Unexpected authorization"),
    );
    assert.equal((await app.request(endpoint, signedRequest())).status, 503);
  }
});

Deno.test("operational failures return safe 503 responses and partial counts are preserved", async () => {
  const fail = () => Promise.reject(new Error("private details"));
  const partial = { ...counts, failed: 1 };
  const app = createCleanupApp(
    () => Promise.resolve(partial),
    () => token,
    () => Promise.resolve(true),
  );
  const response = await app.request(endpoint, signedRequest());
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), partial);

  for (
    const app of [
      createCleanupApp(fail, () => token, () => Promise.resolve(true)),
      createCleanupApp(
        () => assert.fail("Unexpected cleanup"),
        () => token,
        fail,
      ),
    ]
  ) {
    const result = await app.request(endpoint, signedRequest());
    assert.equal(result.status, 503);
    const body = await result.json();
    assert.equal(body.code, "CLEANUP_FAILED");
    assert.doesNotMatch(JSON.stringify(body), /private details/);
  }
});
