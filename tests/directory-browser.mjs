import assert from "node:assert/strict";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
const origin = process.env.UTLIO_TEST_URL || "http://127.0.0.1:4187";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const ctx = await browser.newContext({
      viewport: { width: 1280, height: 850 },
    }),
    p = await ctx.newPage();
  p.setDefaultTimeout(20000);
  await p.goto(origin + "/directory/");
  const rail = p.locator(".db-sidebar"),
    results = p.locator(".db-results");
  await rail.getByRole("textbox", { name: "Find a category" }).fill("pdf");
  await rail.getByRole("link", { name: /PDF tools/i }).click();
  await results
    .getByRole("heading", { name: "PDF tools", exact: true })
    .waitFor();
  await results.getByRole("button", { name: "Next", exact: true }).click();
  await p.waitForURL("**/*page=2");
  await p.reload();
  await p.getByText(/Page 2 of/).waitFor();
  await results.getByRole("textbox", { name: "Search tools" }).fill("metadata");
  await results.locator(".toolcard").first().waitFor();
  assert((await results.locator(".toolcard").count()) < 24);
  await results
    .getByRole("textbox", { name: "Search tools" })
    .fill("zzzznothing");
  await results.getByRole("heading", { name: "No matching tools" }).waitFor();
  await results
    .getByRole("button", { name: "Clear search", exact: true })
    .click();
  const scan = await new AxeBuilder({ page: p })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    scan.violations.map((v) => v.id),
    [],
  );
  for (const width of [820, 768, 390, 320]) {
    await p.setViewportSize({ width, height: 720 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    const trigger = p.getByRole("button", { name: /Categories/ }).first();
    await trigger.click();
    const dialog = p.getByRole("dialog");
    await dialog
      .getByRole("textbox", { name: "Find a category" })
      .fill("image");
    await dialog.getByRole("link", { name: /Image tools/i }).click();
    await dialog.waitFor({ state: "hidden" });
    await results
      .getByRole("heading", { name: "Image tools", exact: true })
      .waitFor();
    await trigger.click();
    await p.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert(await trigger.evaluate((e) => e === document.activeElement));
  }
  await p.goBack();
  await results
    .getByRole("heading", { name: "PDF tools", exact: true })
    .waitFor();
  console.log(
    "Verified sidebar filtering, results search, pagination, deep links, Back, keyboard dismissal and focus, accessibility, and mobile layouts from 320px.",
  );
} finally {
  await browser.close();
}
