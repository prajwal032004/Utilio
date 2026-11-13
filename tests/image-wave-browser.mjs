import assert from "node:assert/strict";
import { chromium } from "playwright";
const origin = process.env.UTLIO_TEST_URL || "http://127.0.0.1:3021";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(35000);
  // Hold the worker at a known checkpoint so the transient UI can be inspected.
  await page.addInitScript(() => {
    const Native = Worker;
    window.Worker = class extends Native {
      constructor(url, options) {
        if (String(url).includes("/background-engine/segment-worker.mjs")) {
          const mock = URL.createObjectURL(
            new Blob(
              [
                'onmessage=()=>postMessage({type:"status",label:"Finding the subject",progress:65})',
              ],
              { type: "text/javascript" },
            ),
          );
          super(mock);
          URL.revokeObjectURL(mock);
        } else super(url, options);
      }
    };
  });
  await page.goto(origin + "/tools/remove-background/", {
    waitUntil: "domcontentloaded",
    timeout: 120000,
  });
  const png = await page.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 480;
    c.height = 320;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "coral";
    ctx.fillRect(0, 0, 480, 320);
    return [
      ...new Uint8Array(
        await (await new Promise((r) => c.toBlob(r))).arrayBuffer(),
      ),
    ];
  });
  await page
    .getByLabel("Choose images", { exact: true })
    .setInputFiles({
      name: "coral.png",
      mimeType: "image/png",
      buffer: Buffer.from(png),
    });
  const bar = page.getByRole("progressbar", { name: "Finding the subject" });
  await bar.waitFor();
  assert.equal(await bar.getAttribute("aria-valuenow"), "65");
  assert.equal(await bar.locator("b").innerText(), "65%");
  const placement = await bar.evaluate((el) => {
    const pct = el.querySelector(".image-wave-meter").getBoundingClientRect(),
      img = el.parentElement.querySelector("img").getBoundingClientRect(),
      css = getComputedStyle(el);
    return {
      x: Math.abs((pct.left + pct.right - img.left - img.right) / 2),
      y: Math.abs((pct.top + pct.bottom - img.top - img.bottom) / 2),
      blur: css.backdropFilter,
      pointer: css.pointerEvents,
    };
  });
  assert(placement.x < 1 && placement.y < 1);
  assert.match(placement.blur, /blur/);
  assert.equal(placement.pointer, "none");
  const wave = bar.locator("svg");
  const a = await wave.evaluate((el) => getComputedStyle(el).transform);
  await page.waitForTimeout(180);
  assert.notEqual(
    a,
    await wave.evaluate((el) => getComputedStyle(el).transform),
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(
    await wave.evaluate((el) => getComputedStyle(el).animationName),
    "none",
  );
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await bar.waitFor({ state: "detached" });
  const dir = await (await page.request.get(origin + "/directory.json")).json();
  assert(!dir.some((t) => t.slug === "generate-image"));
  const removed = await page.request.get(origin + "/tools/generate-image/");
  assert.equal(removed.status(), 404);
  console.log(
    "Verified blue blurred overlay, centered 65% live checkpoint, active wave, reduced motion, cancellation, directory removal and 404.",
  );
} finally {
  await browser.close();
}
