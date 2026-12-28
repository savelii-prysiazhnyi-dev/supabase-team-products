import assert from "node:assert/strict";
import { admin, cleanupUsers, key, request } from "./local-stack.mjs";

export const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

export function productFixtures() {
  const users = [];
  const teams = [];
  async function user(name, code) {
    const email = "draft-" + crypto.randomUUID() + "@example.test";
    const password = "Test-password-123";
    const created = await request("/auth/v1/admin/users", admin, {
      email,
      password,
      email_confirm: true,
    });
    assert.ok(created.body.id);
    const id = created.body.id;
    users.push(id);
    const login = await request("/auth/v1/token?grant_type=password", key, {
      email,
      password,
    });
    const token = login.body.access_token;
    assert.ok(token);
    if (!name) return { token, id };
    const response = code
      ? await request("/functions/v1/api/team/join", token, {
        displayName: name,
        inviteCode: code,
      })
      : await request("/functions/v1/api/team/create", token, {
        displayName: name,
        teamName: name + " team",
      });
    assert.equal(response.status, 200);
    const team = response.body.team;
    if (!code) teams.push(team.id);
    return { token, id, email, password, team };
  }
  async function cleanup() {
    for (const id of teams) {
      const list = await request(
        "/storage/v1/object/list/product-images",
        admin,
        { prefix: id + "/" },
      );
      assert.equal(list.status, 200);
      const prefixes = [];
      for (const folder of list.body) {
        const prefix = id + "/" + folder.name + "/";
        const objects = await request(
          "/storage/v1/object/list/product-images",
          admin,
          { prefix },
        );
        for (const file of objects.body) prefixes.push(prefix + file.name);
      }
      if (prefixes.length) {
        assert.equal(
          (await request("/storage/v1/object/product-images", admin, {
            prefixes,
          }, "DELETE")).status,
          200,
        );
      }
      assert.equal(
        (await request(
          "/rest/v1/products?team_id=eq." + id,
          admin,
          undefined,
          "DELETE",
        )).status,
        204,
      );
    }
    await cleanupUsers(users);
  }
  return { user, cleanup };
}
