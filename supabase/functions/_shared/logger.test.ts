import assert from "node:assert/strict";
import { Hono } from "hono";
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
