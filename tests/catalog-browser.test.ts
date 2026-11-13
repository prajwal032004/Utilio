import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve, extname, sep } from "node:path";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { AxeBuilder } from "@axe-core/playwright";
import { specBySlug, tools } from "../lib/catalog";

async function main() {
  let origin = process.env.UTLIO_TEST_ORIGIN;
  const root = resolve("out");
  const mime: Record<string, string> = {
    ".html": "text/html",
    ".js": "application/javascript",
    ".mjs": "application/javascript",
    ".css": "text/css",
    ".json": "application/json",
    ".woff2": "font/woff2",
    ".svg": "image/svg+xml",
    ".txt": "text/plain",
  };
  const server = createServer(async (req, res) => {
    try {
      const pathname = decodeURIComponent(
        new URL(req.url!, "http://localhost").pathname,
      );
      const target = resolve(
        root,
        "." + pathname + (pathname.endsWith("/") ? "index.html" : ""),
      );
      if (!target.startsWith(root + sep)) {
        res.writeHead(403).end();
        return;
      }
      const bytes = await readFile(target);
      res
        .writeHead(200, {
          "Content-Type": mime[extname(target)] || "application/octet-stream",
        })
        .end(bytes);
    } catch {
      res.writeHead(404).end();
    }
  });
  if (!origin) {
    await readFile(resolve(root, "index.html"));
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    origin = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
  }
  const browser = await chromium.launch({
    channel: process.env.UTLIO_BROWSER_CHANNEL || "chrome",
    headless: true,
  });
  try {
    const ctx = await browser.newContext({
      permissions: ["clipboard-read", "clipboard-write"],
    });
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const go = (slug: string) => page.goto(origin + "/tools/" + slug + "/");
    const panel = page.getByRole("region", { name: "Interactive tool" });
    const result = panel.getByLabel("Calculated result");
    const output = (expected: string) =>
      page.waitForFunction((value) => {
        return (
          document.querySelector(".util-resultbox pre")?.textContent === value
        );
      }, expected);
    await go("json-formatter");
    await output('{\n  "ready": true\n}');
    await panel
      .getByLabel("JSON", { exact: true })
      .fill('{"id":9007199254740993}');
    await output('{\n  "id": 9007199254740993\n}');
    await panel.getByRole("button", { name: "Copy result" }).click();
    assert.equal(
      (await page.evaluate(() => navigator.clipboard.readText())).replace(
        /\r\n/g,
        "\n",
      ),
      '{\n  "id": 9007199254740993\n}',
    );
    const downloadPromise = page.waitForEvent("download");
    await panel.getByRole("button", { name: "Save text" }).click();
    const download = await downloadPromise;
    assert.equal(download.suggestedFilename(), "json-formatter.txt");
    assert.equal(
      await readFile((await download.path())!, "utf8"),
      '{\n  "id": 9007199254740993\n}',
    );
    const large = JSON.stringify({ text: "👩‍💻".repeat(10000) });
    await page.getByLabel("JSON", { exact: true }).fill(large);
    await output(JSON.stringify(JSON.parse(large), null, 2));
    await panel.getByLabel("JSON", { exact: true }).fill("{broken");
    await panel.getByRole("button", { name: "Save text" }).waitFor();
    assert.ok(
      await panel.getByRole("button", { name: "Save text" }).isDisabled(),
    );
    await panel.getByRole("button", { name: "Restore example" }).click();
    await output('{\n  "ready": true\n}');
    for (const width of [360, 768, 1440]) {
      await page.setViewportSize({ width, height: 820 });
      await go("inches-to-centimeters");
      await output("2.54 cm");
      const field = panel.getByRole("textbox");
      await field.fill("12");
      await output("30.48 cm");
      await field.fill("1e999");
      await panel
        .getByText("This number is outside the supported range.")
        .waitFor();
      await field.fill("12");
      await output("30.48 cm");
      await panel.getByRole("button", { name: "Copy result" }).focus();
      await page.keyboard.press("Enter");
      assert.equal(
        (await page.evaluate(() => navigator.clipboard.readText())).replace(
          /\r\n/g,
          "\n",
        ),
        "30.48 cm",
      );
      const audit = await new AxeBuilder({ page })
        .include(".util-workspace")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      assert.deepEqual(
        audit.violations.map((v) => [v.id, v.nodes.length]),
        [],
      );
      assert.equal(
        await panel.evaluate((el) => el.scrollWidth <= el.clientWidth),
        true,
      );
      await panel.getByRole("link", { name: "Reverse units" }).click();
      await output("0.393700787402 in");
      assert.ok(await result.isVisible());
    }
    if (process.env.UTLIO_TEST_ALL_TOOLS === "1") {
      const queue = tools.slice();
      let verified = 0;
      await Promise.all(
        Array.from({ length: 8 }, async () => {
          const tab = await ctx.newPage();
          try {
            for (let t = queue.pop(); t; t = queue.pop()) {
              const spec = specBySlug(t.slug)!;
              const response = await tab.goto(
                origin + "/tools/" + t.slug + "/",
              );
              assert.equal(response?.status(), 200, t.slug);
              const expected =
                spec.expected + (spec.outputUnit ? " " + spec.outputUnit : "");
              try {await tab.waitForFunction(
                (value) =>
                  document.querySelector(".util-resultbox pre")?.textContent ===
                  value,
                expected,
                { polling: 100, timeout: 45000 }
              );} catch(err) {
                throw Error(t.slug+" expected "+JSON.stringify(expected)+" but got "+JSON.stringify(await tab.locator(".util-resultbox").allTextContents())+" at "+tab.url(),{cause:err})
              }
              verified++;
              if (verified % 100 === 0)
                console.log(
                  "Verified " + verified + " exported tool workspaces.",
                );
            }
          } finally {
            await tab.close();
          }
        }),
      );
      assert.equal(verified, tools.length);
      console.log(
        "All " +
          verified +
          " utility workspaces returned their expected example result in Chrome.",
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      "Passed utility browser QA for downloads, clipboard, background work, invalid input, keyboard activation, reverse links, three viewport sizes and WCAG scans.",
    );
  } finally {
    await browser.close();
    if (server.listening) server.close();
  }
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

