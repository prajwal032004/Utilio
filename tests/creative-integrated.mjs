import assert from "node:assert/strict";
import { chromium } from "playwright";
import fs from "node:fs/promises";
const origin = process.env.UTLIO_TEST_URL || "http://127.0.0.1:3021";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const context = await browser.newContext();
  const p = await context.newPage(),
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(35000);
  p.setDefaultNavigationTimeout(120000);
  await p.goto(origin + "/tools/image-color-grading/", {
    waitUntil: "domcontentloaded",
  });
  const bytes = await p.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = c.height = 80;
    const x = c.getContext("2d");
    x.fillStyle = "#64503c";
    x.fillRect(0, 0, 80, 80);
    return Array.from(
      new Uint8Array(
        await (await new Promise((r) => c.toBlob(r))).arrayBuffer(),
      ),
    );
  });
  await p
    .getByLabel("Choose images", { exact: true })
    .setInputFiles({
      name: "swatch.png",
      mimeType: "image/png",
      buffer: Buffer.from(bytes),
    });
  const ie = p.getByRole("region", { name: "Image workspace" });
  await ie
    .getByRole("button", { name: "Download image", exact: true })
    .waitFor();
  console.log(
    "Uploaded image",
    await ie.locator("details.photo-controls").getAttribute("open"),
  );
  const exposure = ie.getByRole("slider", { name: /^Exposure/ });
  await exposure.focus();
  await exposure.press("End");
  await ie.getByRole("button", { name: "Undo edit" }).click();
  await ie.getByRole("button", { name: "Redo edit" }).click();
  assert.equal(await exposure.inputValue(), "2");
  await ie.getByRole("button", { name: "Undo edit" }).click();
  await ie.getByLabel("Canvas preset").selectOption("youtube-thumbnail");
  await ie
    .getByRole("button", { name: "Download image", exact: true })
    .waitFor();
  await p.waitForFunction(() =>
    document.querySelector(".ie-summary")?.textContent.includes("1280 × 720"),
  );
  const [download] = await Promise.all([
    p.waitForEvent("download"),
    ie.getByRole("button", { name: "Download image", exact: true }).click(),
  ]);
  const png = await fs.readFile(await download.path());
  assert.equal(png.readUInt32BE(16), 1280);
  assert.equal(png.readUInt32BE(20), 720);
  await ie.getByLabel("Canvas preset").selectOption("");
  await ie.getByRole("button", { name: "Retouch", exact: true }).click();
  await ie.getByRole("button", { name: "Brighten", exact: true }).click();
  const canvas = ie.getByLabel("Retouch photo canvas");
  await p.waitForFunction(
    () => document.querySelector(".retouch-stage canvas")?.width === 80,
  );
  const box = await canvas.boundingBox();
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const light = await canvas.evaluate(
    (c) => c.getContext("2d").getImageData(40, 40, 1, 1).data[0],
  );
  assert(light > 100);
  await ie.getByRole("button", { name: "Undo stroke" }).click();
  assert.equal(
    await canvas.evaluate(
      (c) => c.getContext("2d").getImageData(40, 40, 1, 1).data[0],
    ),
    100,
  );
  await ie.getByRole("button", { name: "Apply retouch" }).click();
  await ie.getByRole("button", { name: "Preview retouched.png" }).waitFor();
  for (const width of [360, 768, 1440]) {
    await p.setViewportSize({ width, height: 800 });
    assert(
      await ie.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      "overflow " + width,
    );
  }
  await p.goto(origin + "/categories/image/");
  assert(
    (await p.getByRole("link", { name: /AI background remover/ }).count()) > 0,
  );
  const paths = await p
    .locator(".toolcard .glyph svg path")
    .evaluateAll((a) => a.map((p) => p.getAttribute("d")));
  assert.equal(new Set(paths).size, paths.length);
  assert.deepEqual(errors, []);
  console.log(
    "Integrated colour, undo/redo, exact preset PNG dimensions, retouch pixels, creative copy handoff, responsive layout and unique tool SVG paths passed.",
  );
} finally {
  await browser.close();
}
