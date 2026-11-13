import { strict as assert } from "node:assert";
import { readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { PDFDocument } from "pdf-lib";
import { unzipSync } from "fflate";
const origin = process.env.UTLIO_TEST_URL || "http://localhost:3000";
const browser = await chromium.launch({
  channel: process.env.UTLIO_BROWSER || "chrome",
  headless: true,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  page.setDefaultTimeout(20000);
  page.setDefaultNavigationTimeout(180000);
  const failures = [];
  page.on("pageerror", (e) => failures.push(String(e)));
  await page.goto(origin + "/tools/pdf-workspace/", {
    timeout: 180000,
    waitUntil: "domcontentloaded",
  });
  const pdf = await PDFDocument.create();
  for (let i = 0; i < 3; i++) {
    const p = pdf.addPage([400 + i * 10, 560]);
    p.drawText("Workspace page " + (i + 1), { x: 32, y: 510 });
  }
  const buffer = Buffer.from(await pdf.save());
  const editor = page.getByRole("region", { name: "PDF editor" });
  const picker = editor.locator("input[type=file]");
  await picker.setInputFiles({
    name: "input.pdf",
    mimeType: "application/pdf",
    buffer,
  });
  await editor.locator(".pdf-paper canvas").waitFor({ timeout: 45000 });
  const second = await PDFDocument.create();
  second.addPage([300, 500]);
  await picker.setInputFiles({
    name: "second.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await second.save()),
  });
  await editor
    .getByRole("button", { name: "View page 4", exact: true })
    .waitFor();
  const mergedEvent = page.waitForEvent("download");
  await editor
    .getByRole("button", { name: "Download PDF", exact: true })
    .click();
  const mergedFile = await mergedEvent;
  const merged = await PDFDocument.load(
    await readFile(await mergedFile.path()),
  );
  assert.deepEqual(
    merged.getPages().map((p) => p.getWidth()),
    [400, 410, 420, 300],
  );
  await editor.getByRole("button", { name: "Delete selected pages" }).click();
  await editor
    .getByRole("button", { name: "View page 1", exact: true })
    .click();
  await editor
    .getByRole("button", { name: "Select page 2", exact: true })
    .click();
  await editor.getByRole("button", { name: "Rotate clockwise" }).click();
  await editor.getByRole("button", { name: "Show original" }).click();
  await editor.getByRole("button", { name: "Show edited" }).click();
  await editor.getByRole("button", { name: "Crop selected pages" }).click();
  await editor.getByRole("button", { name: "Apply", exact: true }).click();
  await editor
    .getByRole("button", { name: "Duplicate selected pages" })
    .click();
  assert.equal(await editor.locator(".pdf-thumb").count(), 5);
  await editor.getByRole("button", { name: "Undo", exact: true }).click();
  await editor.getByRole("button", { name: "Redo", exact: true }).click();
  assert.equal(await editor.locator(".pdf-thumb").count(), 5);
  await editor
    .getByRole("button", { name: "View page 2", exact: true })
    .click();
  await editor.getByRole("button", { name: "Delete selected pages" }).click();
  await editor
    .getByRole("button", { name: "View page 4", exact: true })
    .click();
  await editor.getByRole("button", { name: "Move earlier" }).click();
  assert.equal(await editor.locator(".pdf-jump input").inputValue(), "3");
  await editor
    .locator(".pdf-thumb")
    .nth(2)
    .dragTo(editor.locator(".pdf-thumb").first());
  await editor
    .getByRole("button", { name: "View page 1", exact: true })
    .click();
  await editor
    .getByRole("button", { name: "View page 3", exact: true })
    .click({ modifiers: ["Shift"] });
  assert.match(await editor.locator(".pdf-actions").innerText(), /3 selected/);
  await editor.getByRole("button", { name: "Zoom in", exact: true }).click();
  assert.match(await editor.locator(".pdf-viewtools").innerText(), /125%/);
  await editor.getByRole("button", { name: "Fit width" }).click();
  await editor.getByRole("button", { name: "Fit page" }).click();
  await editor.getByRole("combobox").selectOption("ranges");
  await editor
    .getByRole("textbox", { name: "Page groups", exact: true })
    .fill("1,3;2,4");
  await editor.getByRole("button", { name: "Preview output" }).click();
  await editor.getByLabel("Output file").fill("2");
  await editor.getByRole("button", { name: "Next page" }).click();
  assert.equal(await editor.locator(".pdf-jump input").inputValue(), "2");
  const dl = Promise.race([
    page.waitForEvent("download", { timeout: 20000 }),
    editor
      .getByRole("alert")
      .waitFor()
      .then(async () => {
        throw Error(await editor.getByRole("alert").innerText());
      }),
  ]);
  await editor.getByRole("button", { name: "Download ZIP" }).click();
  const download = await dl;
  const zip = unzipSync(await readFile(await download.path()));
  const docs = await Promise.all(
    Object.values(zip).map((b) => PDFDocument.load(b)),
  );
  assert.deepEqual(
    docs.map((d) => d.getPageCount()),
    [2, 2],
  );
  assert.deepEqual(
    docs.map((d) => d.getPages().map((p) => p.getWidth())),
    [
      [420, 410],
      [400, 410],
    ],
  );
  assert.deepEqual(
    docs.map((d) => d.getPages().map((p) => p.getRotation().angle)),
    [
      [0, 90],
      [90, 90],
    ],
  );
  await editor.getByRole("button", { name: "Return to editing" }).click();
  await editor.locator(".pdf-stage").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Control+a");
  assert.match(await editor.locator(".pdf-actions").innerText(), /4 selected/);
  await page.keyboard.press("Delete");
  await editor.getByRole("button", { name: "Undo last edit" }).click();
  assert.equal(await editor.locator(".pdf-thumb").count(), 4);
  await picker.setInputFiles({
    name: "bad.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("bogus"),
  });
  await editor.getByRole("alert").waitFor();
  assert.equal(await editor.locator(".pdf-thumb").count(), 4);
  for (const width of [768, 390, 320]) {
    await page.setViewportSize({ width, height: 760 });
    assert.ok(
      await editor.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      "Editor overflow at " + width,
    );
  }
  assert.deepEqual(failures, []);
  console.log(
    "PDF browser test passed. Merge, rotation, crop, undo/redo, duplicate, delete, range selection, drag, zoom, preview and ZIP download verified.",
  );
} finally {
  await browser.close();
}
