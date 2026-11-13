import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import http from "node:http";
const root = path.resolve("out"),
  mime = {
    ".html": "text/html",
    ".js": "text/javascript",
    ".mjs": "text/javascript",
    ".json": "application/json",
    ".css": "text/css",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
    ".wasm": "application/wasm",
    ".png": "image/png",
    ".webmanifest": "application/manifest+json",
  };
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const p = path.resolve(root, "." + decodeURIComponent(url.pathname));
    if (!p.startsWith(root + path.sep) && p !== root) throw Error();
    const file = (await fs.stat(p)).isDirectory()
      ? path.join(p, "index.html")
      : p;
    res.setHeader(
      "Content-Type",
      mime[path.extname(file)] || "application/octet-stream",
    );
    res.end(await fs.readFile(file));
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = "http://127.0.0.1:" + server.address().port;
if(process.env.UTLIO_TEST_EDITORS==="1"){
 process.env.UTLIO_IMAGE_TEST_URL=origin+"/tools/image-studio/";
 process.env.UTLIO_MEDIA_TEST_BASE=origin+"/tools";
 process.env.UTLIO_TEST_URL=origin;
 await import("../tests/image-workspace.mjs");
 await import("../tests/media-workspace.mjs");
 await import("../tests/pdf-browser.mjs");
}
const browser = await chromium.launch({
  channel: process.env.UTLIO_BROWSER_CHANNEL || "chrome",
});
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(origin);
    await page.getByRole("button", { name: "Search tools…" }).waitFor();
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "Overflow at " + width,
    );
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({
    path: path.join(process.env.TEMP || ".", "utlio-dashboard.png"),
    fullPage: true,
  });
  console.log("Dashboard overflow and screenshot checks passed");
  await page.keyboard.press("Control+k");
  await page
    .getByRole("textbox", { name: "Search tools" })
    .fill("json formatter");
  await page.locator(".hits a").first().waitFor();
  await page.keyboard.press("Enter");
  await page.waitForURL("**/tools/json-formatter/");
  await page
    .getByRole("button", { name: "Save json-formatter", exact: true })
    .click();
  await page.goto(origin + "/collection/");
  await page
    .getByRole("heading", { name: "JSON Formatter", exact: false })
    .first()
    .waitFor();
  await page.goto(origin);
  await page.getByRole("button", { name: "Use dark theme" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Use light theme" }).click();
  await page.getByRole("button", { name: "PDF", exact: true }).click();
  assert.equal(await page.locator(".popular .toolcard").count(), 2);
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  assert.deepEqual(
    axe.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
    [],
  );
  console.log('Navigation, accessibility, bookmarks and filters passed; checking offline shell');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.context().setOffline(true);
  await page.reload();
  await page.getByRole("heading", { name: "Your everyday toolkit." }).waitFor();
  await page.keyboard.press("Control+k");
  await page
    .getByRole("textbox", { name: "Search tools" })
    .fill("word counter");
  await page.locator(".hits a").first().waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Responsive, accessibility, navigation, keyboard search, bookmarks, theme, filters and offline shell passed.",
  );
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
