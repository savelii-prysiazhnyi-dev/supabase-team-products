import { chromium } from "playwright";
import assert from "node:assert/strict";
import { png, productFixtures } from "./product-fixtures.mjs";
const fixtures = productFixtures();
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
});
const button = (page, name) => page.getByRole("button", { name, exact: true });
const field = (page, name) => page.getByRole("textbox", { name, exact: true });
const file = { name: "preview.png", mimeType: "image/png", buffer: png };
async function login(user, width = 1440) {
  const context = await browser.newContext({
    viewport: { width, height: 844 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on("pageerror", (error) => console.error(error.message.slice(0, 150)));
  await page.goto("http://localhost:5173/sign-in");
  await page.getByLabel("Email", { exact: true }).fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await button(page, "Sign in").click();
  await button(page, "Create product").waitFor();
  return page;
}
async function create(page, title, upload = false) {
  await button(page, "Create product").click();
  const dialog = page.getByRole("dialog");
  await field(dialog, "Title").fill(title);
  await field(dialog, "Description").fill("Product description");
  if (upload) await dialog.locator("input[type=file]").setInputFiles(file);
  await button(dialog, "Save as draft").click();
  await button(page, "Toggle " + title).waitFor();
  await dialog.waitFor({ state: "hidden" });
}
try {
  const a = await fixtures.user("Alice");

  const c = await fixtures.user("Carol");
  const alice = await login(a);
  await create(alice, "Camera");
  // Drop the response after the gateway has committed. Retrying must reuse the UUID.
  await alice.route("**/functions/v1/api/products", async (route) => {
    const response = await route.fetch();
    assert.equal(response.status(), 200);
    await route.abort();
  }, { times: 1 });
  await button(alice, "Create product").click();
  const dialog = alice.getByRole("dialog");
  await field(dialog, "Title").fill("Printer");
  await field(dialog, "Description").fill("Photo");
  await dialog.locator("input[type=file]").setInputFiles(file);
  await button(dialog, "Save as draft").click();
  await dialog.getByRole("alert").waitFor();
  await button(dialog, "Save as draft").click();
  await dialog.waitFor({ state: "hidden" });
  await button(alice, "Toggle Printer").waitFor();
  assert.equal(await button(alice, "Toggle Printer").count(), 1);
  await button(alice, "View image of Printer").click();
  await alice.getByRole("dialog").getByRole("img").evaluate((img) =>
    img.decode()
  );
  await alice.keyboard.press("Escape");
  await button(alice, "Toggle Camera").click();
  await field(alice, "Title").fill("My local edit");
  await button(alice, "Toggle Camera").click();
  await button(alice, "Toggle Printer").click();
  await field(alice, "Title").fill("Printer v2");
  await button(alice, "Save").click();
  await button(alice, "Toggle Printer v2").waitFor();
  await button(alice, "Toggle Camera").click();
  assert.equal(await field(alice, "Title").inputValue(), "My local edit");
  await alice.getByRole("searchbox").fill("printer");
  await button(alice, "Keep editing").click();
  assert.equal(await field(alice, "Title").inputValue(), "My local edit");
  await alice.getByLabel("Rows per page").selectOption("10");
  await button(alice, "Keep editing").click();
  assert.equal(await field(alice, "Title").inputValue(), "My local edit");
  await alice.locator("summary").click();
  await button(alice, "Sign out").click();
  await button(alice, "Keep editing").click();
  await alice.locator("summary").click();
  await alice.getByText("1 online").waitFor();
  const b = await fixtures.user("Bob", a.team.invite_code);
  await alice.route("**/functions/v1/api/team", (route) => route.abort(), {
    times: 1,
  });
  const bob = await login(b, 390);
  await alice.getByText(/Unable to refresh your team/).waitFor();
  assert.equal(await field(alice, "Title").inputValue(), "My local edit");
  await button(alice, "Retry").click();
  await alice.getByText("2 online").waitFor();
  await button(bob, "Toggle members").click();
  await bob.getByText("2 online").waitFor();
  await button(bob, "Close members").click();
  const tab = await bob.context().newPage();
  await tab.goto("http://localhost:5173/products");
  await button(tab, "Toggle members").click();
  await tab.getByText("2 online").waitFor({ timeout: 12000 });
  await tab.close();
  await alice.context().setOffline(true);
  await alice.getByText("Reconnecting…").waitFor();
  assert.equal(await alice.getByRole("img", { name: "Online" }).count(), 0);
  await alice.context().setOffline(false);
  await alice.getByText("2 online").waitFor({ timeout: 20000 });
  await button(bob, "Toggle Camera").click();
  await field(bob, "Title").fill("Bob edit");
  await bob.locator("input[type=file]").setInputFiles(file);
  await button(bob, "Save").click();
  await button(bob, "Toggle Bob edit").waitFor();
  await button(alice, "Refresh products").click();
  await button(alice, "Toggle Bob edit").waitFor();
  assert.equal(await field(alice, "Title").inputValue(), "My local edit");
  await button(alice, "Save").click();
  await button(alice, "Reload latest").click();
  await button(alice, "Discard").click();
  await alice.waitForFunction(() =>
    document.querySelector('input[placeholder="Enter product title"]')
      ?.value === "Bob edit"
  );
  await button(alice, "Cancel").click();
  await button(bob, "Toggle Bob edit").click();
  await button(bob, "Remove").click();
  await button(bob, "Save").click();
  await button(bob, "View image of Bob edit").waitFor({ state: "hidden" });
  await button(bob, "Create product").click();
  await field(bob.getByRole("dialog"), "Title").fill("Keep this");
  await bob.keyboard.press("Escape");
  await button(bob, "Keep editing").click();
  await button(bob, "Cancel").click();
  await button(bob, "Discard").click();
  await create(bob, "Mobile product", true);
  await button(bob, "Filters").click();
  await button(bob, "Show products").click();
  await button(bob, "Toggle Mobile product").click();
  await button(bob, "Cancel").click();
  await button(bob, "Toggle Bob edit").click();
  await field(bob, "Title").fill("Unsaved");
  await button(alice, "Refresh products").click();
  await button(alice, "Publish Bob edit").click();
  await button(alice, "Publish").click();
  await alice.getByText("Active", { exact: true }).waitFor();
  await button(bob, "Save").click();
  await button(bob, "Reload latest").waitFor();
  await bob.getByText("Active", { exact: true }).waitFor();
  assert.equal(await field(bob, "Title").inputValue(), "Unsaved");
  await button(bob, "Reload latest").click();
  await button(bob, "Discard").click();
  await button(bob, "Delete Bob edit").click();
  await button(bob, "Cancel").click();
  await button(bob, "Toggle Mobile product").click();
  await field(bob, "Title").fill("Another unsaved edit");
  await button(alice, "Delete Bob edit").click();
  await button(alice, "Delete").click();
  await button(alice, "Toggle Bob edit").waitFor({ state: "hidden" });
  await alice.getByRole("searchbox").fill("Bob");
  await alice.getByText("No matching products").waitFor();
  await button(alice, "Filters").click();
  await button(alice, "Status · 2").click();
  await alice.getByRole("checkbox", { name: /deleted/i }).click();
  await button(alice, "Status · 3").waitFor();
  await alice.keyboard.press("Escape");
  await button(alice, "Creation date").click();
  await button(alice, "Today").click();
  await button(alice, "Apply").click();
  await alice.waitForURL((url) => url.searchParams.has("from"));
  await button(alice, "Toggle Bob edit").click();
  await alice.getByText(/Eligible for removal/).waitFor();
  assert.equal(await field(alice, "Title").count(), 0);
  await bob.locator("summary").click();
  await button(bob, "Sign out").click();
  await button(bob, "Discard").click();
  await bob.waitForURL("**/sign-in");
  await alice.getByText("1 online").waitFor({ timeout: 20000 });
  await alice.getByRole("img", { name: "Offline" }).waitFor();
  const carol = await login(c, 768);
  await carol.getByText("No products yet").waitFor();
  await button(carol, "Toggle members").click();
  await carol.getByRole("complementary").waitFor();
  await carol.getByText("1 online").waitFor();
  assert.equal(await carol.getByText("Alice").count(), 0);
  await button(carol, "Toggle members").click();
  await carol.getByRole("complementary").waitFor({ state: "hidden" });
  console.log(
    "Draft browser journey passed for teammates, mobile, conflicts, images and isolation.",
  );
} catch (error) {
  for (const context of browser.contexts()) {
    for (const page of context.pages()) {
      console.log(
        new URL(page.url()).pathname,
        (await page.locator("body").innerText()).slice(-420),
      );
    }
  }
  throw error;
} finally {
  await browser.close();
  await fixtures.cleanup();
}
