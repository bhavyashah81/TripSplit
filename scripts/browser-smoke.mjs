// Optional browser regression test, using an isolated SQLite database.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { createApp, createStorage } from "../server.mjs";
const storage = createStorage(":memory:");
const server = createApp(storage);
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = "http://127.0.0.1:" + server.address().port;
let browser;
try {
  const errors = [];
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
  mkdirSync("artifacts", { recursive: true });
  const firstVisit = async (context) => {
    const page = await context.newPage();
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(base);
    await page.getByRole("heading", { name: "Where are you headed?", exact: true }).waitFor();
    assert.equal(await page.locator("#trip-shell").isVisible(), false);
    const primary = page.getByRole("button", { name: "Create a trip", exact: true });
    const demo = page.getByRole("button", { name: "Try a demo", exact: true });
    assert.equal(await primary.isVisible(), true);
    assert.equal(await demo.isVisible(), true);
    assert.ok((await demo.boundingBox()).y > (await primary.boundingBox()).y);
    assert.ok((await demo.boundingBox()).height < (await primary.boundingBox()).height);
    assert.equal(await page.evaluate(() => localStorage.getItem("tripsplit-local")), null);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
    );
    return page;
  };
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await firstVisit(desktop);
  await page.screenshot({ path: "artifacts/welcome.png" });
  // Cancelling first-time setup should not load or save a sample trip.
  await page.getByRole("button", { name: "Create a trip", exact: true }).click();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("heading", { name: "Where are you headed?", exact: true }).waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem("tripsplit-local")), null);
  // Create a genuine trip with no demo content.
  await page.getByRole("button", { name: "Create a trip", exact: true }).click();
  await page.getByLabel("Trip name", { exact: true }).fill("Toronto weekend");
  await page.getByLabel("Destination", { exact: true }).fill("Toronto");
  await page.getByLabel("Start date", { exact: true }).fill("2027-07-01");
  await page.getByLabel("End date", { exact: true }).fill("2027-07-03");
  await page.getByLabel("Group budget (optional)", { exact: true }).fill("1000");
  await page
    .getByLabel("Travelers (comma-separated)", { exact: true })
    .fill("Alex, Maya, Jordan, Sam");
  await page.screenshot({ path: "artifacts/create-trip.png" });
  await page.getByRole("button", { name: "Create trip", exact: true }).click();
  await page.getByRole("heading", { name: "Toronto weekend", exact: true }).waitFor();
  assert.equal(await page.locator(".metric.highlight strong").textContent(), "$0.00");
  const draft = await page.evaluate(() => JSON.parse(localStorage.getItem("tripsplit-local")));
  assert.deepEqual(
    draft.members.map((member) => member.name),
    ["Alex", "Maya", "Jordan", "Sam"],
  );
  assert.deepEqual([draft.expenses, draft.itinerary, draft.settlements], [[], [], []]);
  await page.reload();
  await page.getByRole("heading", { name: "Toronto weekend", exact: true }).waitFor();
  await page.getByRole("button", { name: "Add expense", exact: true }).click();
  await page.getByLabel("Description", { exact: true }).fill("Hotel");
  await page.getByLabel("Amount (CAD)", { exact: true }).fill("480.00");
  await page.locator('select[name="category"]').selectOption("Stay");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByText("$480.00", { exact: true }).first().waitFor();
  assert.equal(await page.locator(".metric.highlight strong").textContent(), "$480.00");
  await page.getByRole("button", { name: "Share trip", exact: true }).click();
  await page.getByRole("button", { name: "Create invite", exact: true }).click();
  await page.getByText("Shared trip · Synced", { exact: true }).waitFor();
  assert.match(page.url(), /#trip=[A-Za-z0-9_-]{43}$/);
  // A new phone-sized browser must open the shared trip directly from its link.
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
  });
  const phone = await mobile.newPage();
  phone.on("pageerror", (error) => errors.push(error.message));
  await phone.goto(page.url());
  await phone.getByRole("heading", { name: "Toronto weekend", exact: true }).waitFor();
  await phone.getByText("$480.00", { exact: true }).first().waitFor();
  assert.equal(
    await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
  await phone.getByRole("button", { name: "Itinerary", exact: true }).click();
  await phone.getByRole("button", { name: "Add activity", exact: true }).first().click();
  await phone.getByLabel("Activity", { exact: true }).fill("City walk");
  await phone.getByLabel("Location", { exact: true }).fill("City centre");
  await phone.getByRole("button", { name: "Save", exact: true }).click();
  await phone.getByText("City walk", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Itinerary", exact: true }).click();
  await page.getByText("City walk", { exact: true }).waitFor({ timeout: 10000 });
  // The optional demo is available only when a new visitor explicitly selects it.
  const demoDesktop = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const demo = await firstVisit(demoDesktop);
  await demo.getByRole("button", { name: "Try a demo", exact: true }).click();
  await demo.getByRole("heading", { name: "Montréal weekend", exact: true }).waitFor();
  assert.equal(await demo.locator(".metric.highlight strong").textContent(), "$833.20");
  await demo.screenshot({ path: "artifacts/desktop.png", fullPage: true });
  const demoMobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
  });
  const demoPhone = await firstVisit(demoMobile);
  await demoPhone.screenshot({ path: "artifacts/mobile-welcome.png" });
  await demoPhone.getByRole("button", { name: "Create a trip", exact: true }).click();
  assert.equal(await demoPhone.getByRole("dialog").isVisible(), true);
  assert.equal(
    await demoPhone.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
  await demoPhone.getByRole("button", { name: "Cancel", exact: true }).click();
  await demoPhone.getByRole("button", { name: "Try a demo", exact: true }).click();
  await demoPhone.getByRole("heading", { name: "Montréal weekend", exact: true }).waitFor();
  assert.equal(await demoPhone.locator(".metric.highlight strong").textContent(), "$833.20");
  await demoPhone.screenshot({ path: "artifacts/mobile.png" });
  // Invalid links must not silently open a demo.
  const invalid = await browser.newContext();
  const invalidPage = await invalid.newPage();
  invalidPage.on("pageerror", (error) => errors.push(error.message));
  await invalidPage.goto(base + "#trip=" + "A".repeat(43));
  await invalidPage.getByRole("heading", { name: "Where are you headed?", exact: true }).waitFor();
  await invalidPage.getByText(/Could not open invite/).waitFor();
  assert.equal(await invalidPage.locator("#trip-shell").isVisible(), false);
  assert.deepEqual(errors, []);
  console.log(
    "Welcome screen, real trip creation, cancellation, reload, expense entry, invite, cross-device sync and optional demo checks passed.",
  );
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
  storage.close();
}
