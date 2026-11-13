import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { unzipSync } from "fflate";
import { geometry, signature } from "../public/image-engine/renderer.mjs";

assert.equal(
  signature(Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])),
  "image/png",
);
assert.equal(signature(new Uint8Array(12)), "");
assert.deepEqual(
  geometry(200, 100, {
    crop: { x: 25, y: 10, w: 50, h: 80 },
    turn: 1,
    maxEdge: 50,
  }),
  { x: 50, y: 10, sw: 100, sh: 80, width: 40, height: 50 },
);
const url = process.env.UTLIO_IMAGE_TEST_URL;
if (!url)
  throw new Error("Set UTLIO_IMAGE_TEST_URL to the running image workspace.");
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(url);
  const generated = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 120;
    canvas.height = 80;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ff0000";
    ctx.fillRect(0, 0, 60, 80);
    ctx.fillStyle = "#0000ff";
    ctx.fillRect(60, 0, 60, 80);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  const buffer = Buffer.from(generated, "base64");
  await page.locator(".ie input[type=file]").setInputFiles([
    { name: "first.png", mimeType: "image/png", buffer },
    { name: "second.png", mimeType: "image/png", buffer },
  ]);
  const ie = page.locator(".ie");
  await ie.getByText("120 × 80 · 1 KB", { exact: true }).waitFor();
  await ie.getByText("Original metadata").click();
  assert.equal(
    await ie
      .locator(".ie-metadata dd")
      .filter({ hasText: "8 bits per channel" })
      .count(),
    1,
  );
  await ie.getByText("Original metadata").click();
  const download = ie.getByRole("button", {
    name: "Download image",
    exact: true,
  });
  await ie.getByRole("button", { name: "Compare", exact: true }).click();
  await ie.getByLabel("Comparison position").fill("25");
  assert.equal(
    await ie.locator(".ie-divider").evaluate((el) => el.style.left),
    "25%",
  );
  await ie.getByRole("button", { name: "Zoom in", exact: true }).click();
  assert.equal(await ie.locator(".ie-zoom output").textContent(), "125%");
  await ie.getByRole("button", { name: "Fit image to view" }).click();
  await ie.getByRole("button", { name: "Crop", exact: true }).click();
  await ie.getByLabel("Width", { exact: true }).fill("50");
  await ie.getByRole("button", { name: "Apply crop", exact: true }).click();
  await ie.getByText("60 × 80 · 1 KB", { exact: true }).waitFor();
  await ie.getByRole("button", { name: "0°", exact: true }).click();
  await ie.getByText("80 × 60 · 1 KB", { exact: true }).waitFor();
  const pixel = await ie.locator(".ie-photo>img").evaluate(async (img) => {
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0);
    return Array.from(ctx.getImageData(10, 10, 1, 1).data);
  });
  assert.deepEqual(pixel, [255, 0, 0, 255]);
  await ie.getByLabel("Format", { exact: true }).selectOption("image/jpeg");
  await ie.getByLabel("Longest edge").selectOption("custom");
  await ie.getByLabel("Maximum pixels").fill("40");
  await ie.getByText("40 × 30 · 1 KB", { exact: true }).waitFor();
  const [single] = await Promise.all([
    page.waitForEvent("download"),
    download.click(),
  ]);
  assert.equal(single.suggestedFilename(), "first-utlio.jpg");
  const bytes = await readFile(await single.path());
  assert.equal(signature(bytes.subarray(0, 12)), "image/jpeg");
  await ie
    .getByRole("button", { name: "Apply settings to 2 selected" })
    .click();
  await ie.getByRole("button", { name: "Preview second.png" }).focus();
  await page.keyboard.press("Alt+ArrowLeft");
  assert.equal(
    await ie.locator(".ie-thumb").first().locator("span").textContent(),
    "second.png",
  );
  const [zip] = await Promise.all([
    page.waitForEvent("download"),
    ie.getByRole("button", { name: "Export selected (2)" }).click(),
  ]);
  const files = unzipSync(await readFile(await zip.path()));
  assert.deepEqual(Object.keys(files), [
    "001-second-utlio.jpg",
    "002-first-utlio.jpg",
  ]);
  assert.deepEqual(Array.from(files["002-first-utlio.jpg"]), Array.from(bytes));
  for (const width of [360, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    const overflow = await ie.evaluate((el) => el.scrollWidth - el.clientWidth);
    assert.ok(
      overflow <= 1,
      "workspace overflows viewport " + width + " by " + overflow,
    );
  }
  await page
    .locator(".ie input[type=file]")
    .setInputFiles({
      name: "broken.png",
      mimeType: "image/png",
      buffer: Buffer.alloc(16),
    });
  await ie
    .getByRole("alert")
    .getByText(/Choose a PNG/)
    .waitFor();
  await ie.getByRole("button", { name: "Remove selected images" }).click();
  await ie.getByRole("heading", { name: "Drop your images here" }).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Image workspace passed image signatures, crop geometry and pixels, comparison, zoom, rotation, resize, local downloads, ZIP contents and ordering, invalid input and responsive layout.",
  );
} finally {
  await browser.close();
}
