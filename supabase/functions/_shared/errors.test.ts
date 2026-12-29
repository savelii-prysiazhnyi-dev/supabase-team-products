import assert from "node:assert/strict";
import { AuthError, PostgrestError } from "@supabase/supabase-js";
import { Hono } from "hono";
import { z } from "zod";
import { ApiError, errorHandler } from "./errors.ts";
import { validateJson } from "./validation.ts";

function databaseError(code: string, message = "private") {
  return new PostgrestError({
    code,
    message,
    details: "private",
    hint: "private",
  });
}

Deno.test("global handler maps known errors and hides implementation details", async () => {
  for (
    const [error, status, code] of [
      [new Error("private"), 500, "INTERNAL_ERROR"],
      [databaseError("XX000"), 500, "INTERNAL_ERROR"],
      [databaseError("PT400"), 400, "INVALID_INPUT"],
      [
        databaseError("PT400", "INVALID_INVITE_CODE"),
        400,
        "INVALID_INVITE_CODE",
      ],
      [databaseError("23505"), 409, "CONFLICT"],
      [databaseError("42501"), 403, "FORBIDDEN"],
      [databaseError("PGRST301"), 401, "UNAUTHORIZED"],
      [new AuthError("private", 403), 401, "UNAUTHORIZED"],
      [new AuthError("private", 429), 429, "RATE_LIMITED"],
      [new AuthError("private", 0), 500, "INTERNAL_ERROR"],
    ] as const
  ) {
    const app = new Hono();
    app.onError(errorHandler);
    app.get("/", () => {
      throw error;
    });
    const response = await app.request("/");
    assert.equal(response.status, status);
    const body = await response.json();
    assert.equal(body.code, code);
    assert.ok(body.message);
    assert.doesNotMatch(JSON.stringify(body), /private/);
  }
});

const app = new Hono();
app.onError(errorHandler);
const schema = z.strictObject({ name: z.string().trim().min(1, "Required") });
app.post("/", async (c) => c.json(await validateJson(c.req, schema)));

Deno.test("JSON validation distinguishes malformed bodies from schema errors", async () => {
  for (const body of ["", "{"]) {
    const response = await app.request("/", { method: "POST", body });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).code, "INVALID_INPUT");
  }
  const response = await app.request("/", {
    method: "POST",
    body: '{"name":" "}',
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), {
    code: "INVALID_INPUT",
    message: "Check the entered values.",
    fields: { name: ["Required"] },
  });
});

Deno.test("JSON validation returns the transformed output", async () => {
  const response = await app.request("/", {
    method: "POST",
    body: '{"name":" Alice "}',
  });
  assert.deepEqual(await response.json(), { name: "Alice" });
});

Deno.test("throttled requests include a safe retry interval", async () => {
  const router = new Hono();
  router.onError(errorHandler);
  router.get("/", () => {
    throw new ApiError(429, "RATE_LIMITED", "Try later.", undefined, 15);
  });
  const response = await router.request("/");
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("Retry-After"), "15");
  assert.equal((await response.json()).retryAfter, 15);
});
