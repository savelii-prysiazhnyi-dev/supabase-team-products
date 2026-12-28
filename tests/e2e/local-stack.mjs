import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
const env = Object.fromEntries(
  execFileSync("pnpm", ["exec", "supabase", "status", "-o", "env"], {
    encoding: "utf8",
  }).split("\n").filter((x) => x.includes("=")).map((x) => {
    const i = x.indexOf("=");
    return [x.slice(0, i), x.slice(i + 1).replace(/^"|"$/g, "")];
  }),
);
export const url = env.API_URL || "http://127.0.0.1:54321";
export const admin = env.SERVICE_ROLE_KEY;
export const key = env.ANON_KEY;
assert.ok(admin && key, "Local keys available");
export async function request(
  path,
  token,
  data,
  method = data ? "POST" : "GET",
) {
  const response = await fetch(url + path, {
    method,
    headers: {
      apikey: token === admin ? admin : key,
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: data ? JSON.stringify(data) : undefined,
  });
  const body = await response.json().catch(() => null);
  return { status: response.status, body };
}
export async function cleanupUsers(ids) {
  if (!ids.length) return;
  const filter = "in.(" + ids.join(",") + ")";
  for (
    const path of [
      "/rest/v1/profiles?id=" + filter,
      "/rest/v1/teams?created_by=" + filter,
      ...ids.map((id) => "/auth/v1/admin/users/" + id),
    ]
  ) {
    const result = await request(path, admin, undefined, "DELETE");
    assert.ok(
      result.status >= 200 && result.status < 300,
      "Test fixture cleanup failed: " + result.status,
    );
  }
}
