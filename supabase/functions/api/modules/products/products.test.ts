import assert from "node:assert/strict";
import { Hono } from "hono";
import { errorHandler } from "../../../_shared/errors.ts";
import { validateMultipart } from "../../../_shared/validation.ts";
import { app } from "../../app.ts";
import { createSchema, editSchema, listSchema } from "./schemas.ts";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../../_shared/database.types.ts";
import { removeUnused } from "./images.ts";
import { editProduct } from "./service.ts";

Deno.test("products authenticate reads and writes before validation and allow PATCH preflight", async () => {
  for (const method of ["GET", "PATCH", "POST"]) {
    const response = await app.request(
      "/api/products" + (method === "PATCH" ? "/some-id" : ""),
      { method },
    );
    assert.equal(response.status, 401);
  }
  const result = await app.request("/api/products/some-id", {
    method: "OPTIONS",
    headers: {
      Origin: "http://localhost:5173",
      "Access-Control-Request-Method": "PATCH",
    },
  });
  assert.match(
    result.headers.get("access-control-allow-methods") ?? "",
    /PATCH/,
  );
});

Deno.test("draft fields and pagination enforce strict boundaries", () => {
  const draft = {
    id: crypto.randomUUID(),
    title: "😀".repeat(100),
    description: "d".repeat(2000),
  };
  assert.ok(createSchema.safeParse(draft).success);
  for (
    const extra of [
      { title: draft.title + "x" },
      { description: " " },
      { description: draft.description + "x" },
      { status: "active" },
      { version: "1" },
      {
        image: new File([new Uint8Array(2 * 1024 * 1024 + 1)], "image.png", {
          type: "image/png",
        }),
      },
    ]
  ) {
    assert.ok(!createSchema.safeParse({ ...draft, ...extra }).success);
  }
  assert.deepEqual(listSchema.parse({}), {
    page: 1,
    pageSize: 20,
    status: ["draft", "active"],
    sort: "newest",
  });
  for (
    const invalid of [
      { status: "draft,no" },
      { creator: "bad" },
      { sort: "title" },
      { from: "2026-01-01T00:00:00Z", before: "2025-01-01T00:00:00Z" },
      { page: "1.5" },
      { pageSize: "999" },
      { teamId: "x" },
    ]
  ) assert.ok(!listSchema.safeParse(invalid).success);
  assert.deepEqual(
    editSchema.parse({ title: " Updated ", expectedVersion: "3" }),
    { title: "Updated", expectedVersion: 3 },
  );
  for (
    const input of [
      { expectedVersion: "1" },
      { expectedVersion: "0", description: "a" },
      { expectedVersion: "1", removeImage: "false" },
      { title: "A" },
    ]
  ) assert.ok(!editSchema.safeParse(input).success);
});
Deno.test("multipart inputs reject duplicate fields and malformed bodies", async () => {
  const router = new Hono();
  router.onError(errorHandler);
  router.post(
    "/",
    async (c) => c.json(await validateMultipart(c.req, editSchema)),
  );
  const form = new FormData();
  form.append("expectedVersion", "1");
  form.append("title", "First");
  form.append("title", "Second");
  for (const body of [form, "wrong"]) {
    const response = await router.request("/", { method: "POST", body });
    assert.equal(response.status, 400);
  }
});

Deno.test("cleanup rechecks references and tolerates a failed removal before retry", async () => {
  let referenced = true;
  let attempts = 0;
  const client = createClient<Database>("http://localhost:54321", "test", {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      fetch: (_url, init) => {
        if (String(_url).includes("/storage/") && init?.method === "DELETE") {
          attempts++;
          return Promise.resolve(
            attempts === 1
              ? Response.json({ message: "Unavailable" }, { status: 500 })
              : Response.json([]),
          );
        }
        return Promise.resolve(
          Response.json(referenced ? [{ id: "existing" }] : []),
        );
      },
    },
  });
  const remove = () => removeUnused("fixture.png", () => client);
  await remove();
  assert.equal(attempts, 0);
  referenced = false;
  await remove();
  assert.equal(attempts, 1);
  await remove();
  assert.equal(attempts, 2);
});

Deno.test("a missed conditional edit cannot succeed merely because the image path matches", async () => {
  const id = crypto.randomUUID();
  const teamId = crypto.randomUUID();
  const userId = crypto.randomUUID();
  const path = `${teamId}/${id}/${crypto.randomUUID()}.png`;
  const row = {
    id,
    team_id: teamId,
    created_by: userId,
    title: "Original",
    description: "Description",
    status: "draft",
    version: 1,
    image_path: path,
    profiles: { display_name: "Alice" },
  };
  let read = 0;
  const client = createClient<Database>("https://local.test", "test", {
    auth: { persistSession: false, autoRefreshToken: false },
    db: { retry: false },
    global: {
      fetch: (_url, init) => {
        if (init?.method === "PATCH") return Promise.resolve(Response.json([]));
        read++;
        return Promise.resolve(
          Response.json([
            read === 1 ? row : { ...row, version: 2, title: "Teammate's edit" },
          ]),
        );
      },
    },
  });
  await assert.rejects(
    editProduct({ client, userId, teamId }, id, {
      expectedVersion: 1,
      title: "My edit",
      imagePath: path,
    }),
    { status: 409, code: "CONFLICT" },
  );
});
