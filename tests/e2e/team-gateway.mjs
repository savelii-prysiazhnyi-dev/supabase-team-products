import assert from "node:assert/strict";
import { admin, cleanupUsers, key, request } from "./local-stack.mjs";
const users = [];
try {
  for (const name of ["Alice", "Bob", "Carol", "Dana", "Eve"]) {
    const email = `phase2-${name.toLowerCase()}-${Date.now()}@example.test`;
    const password = "Test-password-123";
    const result = await request("/auth/v1/admin/users", admin, {
      email,
      password,
      email_confirm: true,
    });
    assert.ok(result.body?.id, "Create test user: " + result.status);
    users.push({ name, id: result.body.id });
    const login = await request("/auth/v1/token?grant_type=password", key, {
      email,
      password,
    });
    assert.ok(login.body?.access_token, "Sign in: " + login.status);
    users.at(-1).token = login.body.access_token;
  }
  const [a, b, c, d, e] = users;
  const base = "/functions/v1/api/team";
  const call = (u, path = "", body) => request(base + path, u.token, body);
  const before = await call(a);
  assert.equal(before.status, 200, JSON.stringify(before.body));
  assert.equal(before.body.team, null);
  const [r1, r2] = await Promise.all([
    call(a, "/create", { displayName: "Alice", teamName: "Phase 2 " + a.id }),
    call(a, "/create", {
      displayName: "Alice alternative",
      teamName: "Phase 2 " + a.id,
    }),
  ]);
  assert.equal(r1.status, 200, JSON.stringify(r1.body));
  assert.equal(r2.status, 200, JSON.stringify(r2.body));
  assert.equal(r1.body.team.id, r2.body.team.id);
  const code = r1.body.team.invite_code;
  const joined = await call(b, "/join", {
    displayName: "Bob",
    inviteCode: code,
  });
  assert.equal(joined.status, 200, JSON.stringify(joined.body));
  assert.equal(joined.body.team.id, r1.body.team.id);
  const other = await call(c, "/create", {
    displayName: "Carol",
    teamName: "Phase 2 " + c.id,
  });
  assert.equal(other.status, 200, JSON.stringify(other.body));
  assert.equal(other.body.team.members.length, 1);
  assert.equal((await call(a)).body.team.members.length, 2);
  assert.equal((await call(d)).body.team, null);
  const invalid = await call(d, "/join", { displayName: "Dana", inviteCode: "!!!!!!" });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.code, "INVALID_INPUT");
  assert.ok(invalid.body.fields.inviteCode.length);
  const spoofed = await call(d, "/create", {
    displayName: "Dana",
    teamName: "Unexpected team",
    userId: a.id,
  });
  assert.equal(spoofed.status, 400);
  assert.equal(spoofed.body.code, "INVALID_INPUT");
  const [j1, j2] = await Promise.all([
    call(d, "/join", { displayName: "Dana", inviteCode: code }),
    call(d, "/create", {
      displayName: "Dana alternative",
      teamName: "Phase 2 " + d.id,
    }),
  ]);
  assert.equal(j1.status, 200, JSON.stringify(j1.body));
  assert.equal(j2.status, 200, JSON.stringify(j2.body));
  assert.equal(j1.body.team.id, j2.body.team.id);
  const [jj1, jj2] = await Promise.all([
    call(e, "/join", { displayName: "Eve", inviteCode: code }),
    call(e, "/join", {
      displayName: "Eve alternative",
      inviteCode: other.body.team.invite_code,
    }),
  ]);
  assert.equal(jj1.status, 200);
  assert.equal(jj2.status, 200);
  assert.equal(jj1.body.team.id, jj2.body.team.id);
  const teams = await request(
    "/rest/v1/teams?created_by=in.(" + users.map((u) => u.id).join(",") + ")",
    admin,
  );
  assert.equal(teams.body.length, j1.body.team.id === r1.body.team.id ? 2 : 3);
  console.log(
    "Gateway tests passed: verified sessions, create/create, create/join, join/join, isolation, invalid input, no orphan teams.",
  );
} finally {
  await cleanupUsers(users.map((user) => user.id));
}
