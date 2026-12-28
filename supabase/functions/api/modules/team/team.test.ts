import assert from "node:assert/strict";
import { createSchema, joinSchema } from "./schemas.ts";
import { generateInviteCode } from "./service.ts";

Deno.test("onboarding accepts Unicode names and normalizes pasted invite codes", () => {
  assert.deepEqual(
    joinSchema.parse({ displayName: "  Олена  ", inviteCode: " ab12cd " }),
    { displayName: "Олена", inviteCode: "AB12CD" },
  );
  assert.ok(
    createSchema.safeParse({
      displayName: "😀".repeat(50),
      teamName: "Команда",
    }).success,
  );
  assert.ok(
    !createSchema.safeParse({
      displayName: "😀".repeat(51),
      teamName: "Команда",
    }).success,
  );
  assert.ok(
    !joinSchema.safeParse({ displayName: " ", inviteCode: "ABC123" }).success,
  );
});

Deno.test("onboarding rejects caller identity fields", () => {
  assert.ok(
    !createSchema.safeParse({
      displayName: "Alice",
      teamName: "Team",
      userId: "spoofed",
    }).success,
  );
});

Deno.test("generated invite codes have six uppercase alphanumeric characters", () => {
  for (let i = 0; i < 100; i++) {
    assert.match(generateInviteCode(), /^[A-Z0-9]{6}$/);
  }
});
