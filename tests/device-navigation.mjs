import assert from "node:assert/strict";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
const origin = process.env.UTLIO_TEST_URL || "http://127.0.0.1:3021";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 850 },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.goto(origin + "/settings/", { timeout: 120000 });
  const theme = page.getByRole("combobox", { name: /Colour theme/ });
  await theme.selectOption("dark");
  await page.reload();
  await page.waitForFunction(()=>document.querySelector(".device-grid select:not(:disabled)")&&document.documentElement.dataset.theme==="dark");
  assert.equal(await theme.inputValue(), "dark");
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  await page.getByRole("combobox", { name: /Motion/ }).selectOption("reduce");
  await page.waitForFunction(
    () => document.documentElement.dataset.motion === "reduce",
  );
  await page.getByRole("switch", { name: /Remember tool visits/ }).uncheck();
  await page.goto(origin + "/tools/word-counter/");
  await page
    .getByRole("heading", { name: /Word counter/i })
    .first()
    .waitFor();
  assert(
    !(await page.evaluate(() =>
      JSON.parse(localStorage.getItem("utlio:recent") || "[]").includes(
        "word-counter",
      ),
    )),
  );
  await page.getByRole("button", { name: "Enter fullscreen" }).click();
  await page.waitForFunction(() => !!document.fullscreenElement);
  await page.getByRole("link",{name:"Device settings",exact:true}).first().click();await page.waitForURL("**/settings/");await page.waitForFunction(()=>!!document.fullscreenElement);
  await page.getByRole("button", { name: "Exit fullscreen" }).click();
  await page.waitForFunction(() => !document.fullscreenElement);
  await page.goto(origin + "/settings/");
  await page.evaluate(async () => {
    await caches.open("utlio.ai.qa");
    await caches.open("unrelated-qa");
  });
  await page.getByRole("button", { name: "Clear model cache" }).click();
  await page
    .getByRole("status")
    .filter({ hasText: "Cached model files cleared" })
    .first()
    .waitFor();
  assert.deepEqual(
    await page.evaluate(async () => [
      (await caches.keys()).includes("utlio.ai.qa"),
      (await caches.keys()).includes("unrelated-qa"),
    ]),
    [false, true],
  );
  await page
    .getByRole("button", { name: "Restore default preferences" })
    .click();
  await page.waitForFunction(
    () => document.documentElement.dataset.motion === "system",
  );
  await page.evaluate(()=>{document.cookie="_ga=sample;path=/";document.cookie="keep_qa=yes;path=/"});await page.getByRole("button",{name:"Clear cookies"}).click();await page.waitForFunction(()=>!document.cookie.includes("_ga=sample")&&document.cookie.includes("keep_qa=yes"));
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    axe.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    [],
  );
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 800 });
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.getByRole("button", { name: "Open navigation" }).click();
    await page
      .getByRole("dialog")
      .getByRole("link", { name: "PDF tools" })
      .waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
  }
  await page.goto(origin + "/cookies/");
  await page
    .getByRole("heading", { name: "IndexedDB and cached files" })
    .waitFor();
  await page.goto(origin + "/categories/pdf/");
  await page.getByRole("link", { name: /Page editor/ }).waitFor();
  assert((await page.locator(".pdf-library section").count()) >= 11);
  assert((await page.locator(".pdf-library .toolcard").count()) >= 25);
  console.log(
    "Theme and motion persistence, history control, scoped cache clearing, fullscreen enter/exit, keyboard navigation, mobile widths, settings accessibility and PDF library verified.",
  );
} finally {
  await browser.close();
}
