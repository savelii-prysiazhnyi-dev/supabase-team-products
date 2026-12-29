import { chromium } from "playwright";
import assert from "node:assert/strict";
import { cleanupUsers } from "./local-stack.mjs";
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
});
const nonce = Date.now();
const password = "Password-12345";
const emails = ["alice", "bob", "carol", "dana"].map((n) =>
  `phase2-${n}-${nonce}@example.test`
);
const contexts = [];
const signupTimes = new Map();
const userIds = [];
async function waitForEmail(email, subject) {
  for (let i = 0; i < 30; i++) {
    const list = await fetch("http://127.0.0.1:54324/api/v1/messages").then(
      (r) => r.json(),
    );
    const found = list.messages.find((m) =>
      m.To.some((t) => t.Address === email) &&
      m.Subject.toLowerCase().includes(subject)
    );
    if (found) {
      const msg = await fetch(
        "http://127.0.0.1:54324/api/v1/message/" + found.ID,
      ).then((r) => r.json());
      const link = msg.HTML.match(/href="([^"]+)"/)?.[1];
      assert.ok(link);
      return link.replaceAll("&amp;", "&");
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw Error("Email not received: " + subject);
}
async function register(email) {
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });
  contexts.push(ctx);
  const page = await ctx.newPage();
  await page.goto("http://localhost:5173/sign-up");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign up", exact: true }).click();
  await page.getByRole("heading", { name: "Check your email" }).waitFor();
  signupTimes.set(email, Date.now());
  if (email === emails[0]) {
    await page.getByRole("link", { name: "Back to sign in" }).click();
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page.getByRole("heading", { name: "Check your email" }).waitFor();
  }
  await page.goto(await waitForEmail(email, "confirm"));
  await page.waitForURL("**/onboarding", { timeout: 30000 });
  const session = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((key) =>
      key.endsWith("-auth-token")
    );
    return key ? JSON.parse(localStorage.getItem(key)).user.id : null;
  });
  assert.ok(session, "Verified user id exists");
  userIds.push(session);
  return page;
}
try {
  const alice = await register(emails[0]);
  await alice.getByLabel("Display name").fill("Alice");
  await alice.getByRole("button", { name: "Create a team" }).click();
  assert.equal(await alice.getByLabel("Display name").inputValue(), "Alice");
  await alice.getByLabel("Team name").fill("Phase 2 browser " + nonce);
  await alice.getByRole("button", { name: "Create team", exact: true }).click();
  await alice.waitForURL("**/products");
  const code =
    (await alice.getByRole("button", { name: "Copy invite code" }).innerText())
      .trim();
  assert.match(code, /^[A-Z0-9]{6}$/);
  await alice.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await alice.getByRole("button", { name: "Copy invite code" }).click();
  assert.equal(
    await alice.evaluate(() => navigator.clipboard.readText()),
    code,
  );
  const bob = await register(emails[1]);
  await bob.getByLabel("Display name").fill("Bob");
  const join = bob.getByRole("button", { name: "Join team" });
  const invite = bob.getByRole("textbox", { name: "Invite code" });
  assert.equal(await join.count(), 0);
  await invite.fill("ABC");
  assert.equal(await join.count(), 0);
  await invite.fill("ZZZZZZ");
  await bob.getByRole("button", { name: "Join team" }).click();
  await bob.getByRole("alert").waitFor();
  await invite.focus();
  await invite.evaluate((input, code) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", " " + code.toLowerCase() + " ");
    input.dispatchEvent(
      new ClipboardEvent("paste", { bubbles: true, clipboardData }),
    );
  }, code);
  assert.equal(await invite.inputValue(), code);
  await bob.getByRole("button", { name: "Join team" }).click();
  await bob.waitForURL("**/products");
  await bob.getByText("Alice", { exact: true }).waitFor();
  const carol = await register(emails[2]);
  await carol.getByLabel("Display name").fill("Carol");
  await carol.getByRole("button", { name: "Create a team" }).click();
  await carol.getByLabel("Team name").fill("Other team " + nonce);
  await carol.getByRole("button", { name: "Create team", exact: true }).click();
  await carol.waitForURL("**/products");
  assert.equal(await carol.getByText("Alice", { exact: true }).count(), 0);
  const dana = await register(emails[3]);
  await dana.reload();
  await dana.waitForURL("**/onboarding");
  await dana.route("**/functions/v1/api/team", (route) => route.abort());
  await dana.reload();
  await dana.getByRole("heading", { name: "Unable to load your team" })
    .waitFor();
  await dana.unroute("**/functions/v1/api/team");
  await dana.getByRole("button", { name: "Retry" }).click();
  await dana.getByRole("heading", { name: "Join your team" }).waitFor();
  await alice.reload();
  await alice.getByText("Bob", { exact: true }).waitFor();
  const members = alice.getByRole("complementary").getByRole("list");
  await members.getByRole("img", { name: "Online" }).first().waitFor();
  assert.equal(
    await members.evaluate((list) => list.scrollHeight > list.clientHeight),
    false,
  );
  const toggle = alice.getByRole("button", { name: "Toggle members" });
  await alice.setViewportSize({ width: 390, height: 844 });
  await alice.getByRole("complementary").waitFor({ state: "hidden" });
  await toggle.click();
  await alice.getByText("Bob", { exact: true }).waitFor();
  await toggle.click();
  await alice.setViewportSize({ width: 1440, height: 900 });
  await alice.locator("summary").click();
  await alice.getByRole("button", { name: "Sign out" }).click();
  await alice.waitForURL("**/sign-in");
  await alice.getByRole("link", { name: "Forgot password?" }).click();
  // Auth's email cooldown applies to consecutive email requests.
  await new Promise((resolve) =>
    setTimeout(
      resolve,
      Math.max(0, 61000 - (Date.now() - signupTimes.get(emails[0]))),
    )
  );
  await alice.getByLabel("Email", { exact: true }).fill(emails[0]);
  await alice.getByRole("button", { name: "Send reset link" }).click();
  await alice.getByRole("heading", { name: "Check your email" }).waitFor();
  await alice.goto(await waitForEmail(emails[0], "reset"));
  await alice.getByRole("heading", { name: "Set a new password" }).waitFor();
  await alice.getByLabel("New password", { exact: true }).fill(
    "New-password-12345",
  );
  await alice.getByLabel("Confirm password", { exact: true }).fill(
    "New-password-12345",
  );
  await alice.getByRole("button", { name: "Save password" }).click();
  await alice.waitForURL("**/products");
  await alice.locator("summary").click();
  await alice.getByRole("button", { name: "Sign out" }).click();
  await alice.waitForURL("**/sign-in");
  await alice.getByLabel("Email", { exact: true }).fill(emails[0]);
  await alice.getByLabel("Password", { exact: true }).fill(
    "New-password-12345",
  );
  await alice.getByRole("button", { name: "Sign in", exact: true }).click();
  await alice.waitForURL("**/products");
  console.log(
    "Browser signup, verification, create, join, persistence, invalid invite and recovery passed.",
  );
} catch (error) {
  for (const ctx of contexts) {
    for (const page of ctx.pages()) {
      console.log(
        "Browser state:",
        new URL(page.url()).pathname,
        await page.getByRole("alert").allTextContents().catch(() => []),
      );
    }
  }
  throw error;
} finally {
  await browser.close();
  await cleanupUsers(userIds);
}
