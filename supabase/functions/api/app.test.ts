import assert from "node:assert/strict";
import { app, createApp } from "./app.ts";
import { defaultApiKey } from "../_shared/auth.ts";

const origin = "http://localhost:5173";

Deno.test("health responds to the Vite client", async () => {
  const response = await app.request("/api/health", { headers: { origin } });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), origin);
  assert.deepEqual(await response.json(), { status: "ok" });
});

Deno.test("preflight allows only the configured origin", async () => {
  for (const source of [origin, "https://example.org"]) {
    const response = await app.request("/api/health", {
      method: "OPTIONS",
      headers: {
        origin: source,
        "access-control-request-method": "GET",
        "access-control-request-headers": "content-type",
      },
    });
    assert.equal(
      response.headers.get("access-control-allow-origin"),
      source === origin ? origin : null,
    );
    if (source === origin) {
      assert.ok(response.ok);
      assert.match(
        response.headers.get("access-control-allow-methods") ?? "",
        /GET/,
      );
      assert.match(
        response.headers.get("access-control-allow-headers") ?? "",
        /content-type/i,
      );
    }
  }
});

Deno.test("rejects a cross-origin GET even if the gateway allows preflight", async () => {
  const response = await app.request("/api/health", {
    headers: { origin: "https://example.org" },
  });
  assert.equal(response.status, 403);
});

Deno.test("unknown routes return a JSON error", async () => {
  const response = await app.request("/api/missing");
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    code: "NOT_FOUND",
    message: "Route not found",
  });
});

Deno.test("team routes require authentication", async () => {
  for (
    const [path, method] of [["", "GET"], ["/create", "POST"], [
      "/join",
      "POST",
    ]]
  ) {
    const response = await app.request("/api/team" + path, { method });
    assert.equal(response.status, 401);
  }
});

Deno.test("malformed credentials are rejected before body validation", async () => {
  for (const authorization of ["Basic abc", "Bearer", "Bearer a b"]) {
    const response = await app.request("/api/team/join", {
      method: "POST",
      headers: { authorization },
      body: "{",
    });
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), {
      code: "UNAUTHORIZED",
      message: "Sign in to continue.",
    });
  }
});

Deno.test("hosted origins are explicit and can exclude localhost", async () => {
  const deployed = createApp(
    "https://teamproducts.vercel.app,https://preview.example.org",
  );
  for (
    const origin of [
      "https://teamproducts.vercel.app",
      "https://preview.example.org",
    ]
  ) {
    const response = await deployed.request("/api/health", {
      headers: { origin },
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("access-control-allow-origin"), origin);
  }
  for (
    const origin of [
      "http://localhost:5173",
      "https://teamproducts.vercel.app.evil.example",
    ]
  ) {
    const response = await deployed.request("/api/health", {
      headers: { origin },
    });
    assert.equal(response.status, 403);
  }
  assert.throws(() => createApp("*"));
  assert.throws(() => createApp("https://teamproducts.vercel.app/path"));
});

Deno.test("runtime clients use the named default key or the older local key", () => {
  assert.equal(
    defaultApiKey('{"default":"named","other":"unused"}', "legacy"),
    "named",
  );
  assert.equal(defaultApiKey(undefined, "legacy"), "legacy");
  assert.equal(defaultApiKey("{}", "legacy"), "legacy");
  assert.throws(() => defaultApiKey(undefined, undefined));
});
