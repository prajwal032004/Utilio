import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import sharp from "sharp";
import { unzipSync } from "fflate";
import { keyMask } from "../lib/background-key.mjs";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("../", import.meta.url));
const built = await build({
  bundle: true,
  write: false,
  outdir: "scratch",
  jsx: "automatic",
  stdin: {
    resolveDir: root,
    contents: `
import React,{useState} from 'react';import {createRoot} from 'react-dom/client';import Studio from './components/BackgroundStudio';
function Test(){const [files,setFiles]=useState<File[]>([]);const file=files[0];return <><input id="fixture" multiple type="file" onChange={e=>setFiles(Array.from(e.target.files||[]))}/>{file&&<Studio file={file} files={files} tool={location.hash.slice(1)} onApply={f=>{document.title=f.name}}/>}</>;}createRoot(document.getElementById('root')).render(<Test/>);`,
    loader: "tsx",
  },
});
assert.deepEqual(
  [
    ...keyMask(
      new Uint8ClampedArray([0, 255, 0, 255, 255, 0, 0, 255]),
      "#00ff00",
      18,
      12,
    ),
  ],
  [0, 255],
);
const requests = [];
const server = createServer(async (req, res) => {
  requests.push(req.url);
  const headers = (type) => res.setHeader("Content-Type", type);
  if (req.url === "/") {
    headers("text/html");
    res.end(
      '<html lang="en"><title>Background studio test</title><meta name="viewport" content="width=device-width,initial-scale=1"><link href="/test.css" rel="stylesheet"><main id="root"></main><script src="/test.js"></script></html>',
    );
  } else if (["/test.css", "/test.js"].includes(req.url)) {
    headers(req.url.endsWith(".css") ? "text/css" : "text/javascript");
    res.end(
      built.outputFiles.find((f) => f.path.endsWith(req.url.slice(5))).text,
    );
  } else if (/^\/(?:background-engine|ai-runtime)\/[\w.-]+$/.test(req.url)) {
    try {
      const bytes = await readFile(root + "public" + req.url);
      headers(
        req.url.endsWith(".mjs")
          ? "text/javascript"
          : req.url.endsWith(".wasm")
            ? "application/wasm"
            : "application/octet-stream",
      );
      res.setHeader("Content-Length", bytes.length);
      res.end(bytes);
    } catch {
      res.statusCode = 404;
      res.end();
    }
  } else {
    res.statusCode = 404;
    res.end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
});
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 900 } });
  await page.addInitScript(() => {
    const Original = window.Worker;
    window.aiWorkerEvents = [];
    window.Worker = class extends Original {
      constructor(url, opts) {
        super(url, opts);
        const events = window.aiWorkerEvents;
        events.push("created");
        this.addEventListener("message", ({ data }) =>
          events.push(data.label || data.type),
        );
      }
      terminate() {
        window.aiWorkerEvents.push("terminated");
        return super.terminate();
      }
    };
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(240000);
  await page.goto("http://127.0.0.1:" + server.address().port + "/");
  const fixture = await sharp(
    Buffer.from(
      '<svg width="480" height="360"><defs><linearGradient id="b"><stop stop-color="#123061"/><stop offset="1" stop-color="#586895"/></linearGradient><radialGradient id="f" cx=".35" cy=".25" r=".9"><stop stop-color="#ffbc82"/><stop offset=".5" stop-color="#ff6624"/><stop offset="1" stop-color="#b52e23"/></radialGradient></defs><rect width="480" height="360" fill="url(#b)"/><ellipse cx="240" cy="285" rx="100" ry="10" fill="#343a58"/><path d="M233 110q-14-53 29-67l-12 66" fill="#795739"/><path d="M242 90q34-53 72-42-24 48-72 42" fill="#6cab47"/><path d="M239 103c-113-42-145 86-74 165 31 34 52 8 74 11 28 4 53 21 80-15 67-87 35-196-80-161" fill="url(#f)"/></svg>',
    ),
  )
    .png()
    .toBuffer();
  const upload = (buffer) =>
    page
      .locator("#fixture")
      .setInputFiles({ name: "apple.png", mimeType: "image/png", buffer });
  await upload(fixture);
  const studio = page.locator(".bg-studio");
  const maskButton = studio.getByRole("button", { name: "Mask", exact: true });
  async function ready() {
    await Promise.race([
      studio.getByRole("button", { name: "Download cutout" }).waitFor(),
      studio
        .getByRole("alert")
        .waitFor()
        .then(async () => {
          throw new Error(await studio.getByRole("alert").innerText());
        }),
    ]);
  }
  const start = Date.now();
  await ready();
  console.log("Cold inference and first render:", Date.now() - start, "ms");
  await maskButton.click();
  const stats = await studio.locator("canvas").evaluate((c) => {
    const ctx = c.getContext("2d");
    const p = (x, y) => ctx.getImageData(x, y, 1, 1).data[0];
    return { background: p(4, 4), apple: p(240, 190) };
  });
  assert.ok(stats.apple > 210 && stats.background < 45, JSON.stringify(stats));
  await studio.getByRole("button", { name: "Cutout", exact: true }).click();
  const exportFile = async () => {
    const [d] = await Promise.all([
      page.waitForEvent("download"),
      studio.getByRole("button", { name: "Download cutout" }).click(),
    ]);
    return readFile(await d.path());
  };
  async function pixel(bytes, x, y) {
    const { data } = await sharp(bytes)
      .ensureAlpha()
      .extract({ left: x, top: y, width: 1, height: 1 })
      .raw()
      .toBuffer({ resolveWithObject: true });
    return [...data];
  }
  let png = await exportFile();
  const meta = await sharp(png).metadata();
  assert.equal(meta.width, 480);
  assert.equal(meta.height, 360);
  assert.ok((await pixel(png, 4, 4))[3] < 45);
  assert.ok((await pixel(png, 240, 190))[3] > 210);
  const c = studio.locator("canvas");
  await c.focus();
  await page.keyboard.press("Space");
  png = await exportFile();
  assert.equal((await pixel(png, 240, 180))[3], 0);
  await studio.getByRole("button", { name: "Undo mask edit" }).click();
  png = await exportFile();
  assert.ok((await pixel(png, 240, 180))[3] > 210);
  await studio.getByRole("button", { name: "Redo mask edit" }).click();
  await studio.getByRole("button", { name: "Restore", exact: true }).click();
  await c.focus();
  await page.keyboard.press("Space");
  png = await exportFile();
  assert.equal((await pixel(png, 240, 180))[3], 255);
  await studio.getByRole("button", { name: "Color", exact: true }).click();
  await studio.getByLabel("Background color", { exact: true }).fill("#00ff00");
  png = await exportFile();
  assert.deepEqual(await pixel(png, 4, 4), [0, 255, 0, 255]);
  await studio.getByRole("button", { name: "Use in editor" }).click();
  await page.waitForFunction(() => document.title === "apple-cutout.png");
  await studio.getByRole("button", { name: "Gradient", exact: true }).click();
  await studio.getByLabel("Gradient second color").fill("#0000ff");
  png = await exportFile();
  assert.notDeepEqual(await pixel(png, 4, 4), await pixel(png, 475, 350));
  await studio.getByRole("button", { name: "Blur", exact: true }).click();
  png = await exportFile();
  assert.equal((await pixel(png, 4, 4))[3], 255);
  assert.equal(requests.filter((u) => u.endsWith("u2netp.onnx")).length, 1);
  await upload(fixture);
  await studio.getByRole("button", { name: "Cancel", exact: true }).click();
  await studio.getByText("Detection canceled").waitFor();
  await studio.getByRole("button", { name: "Retry detection" }).click();
  await ready();
  assert.equal(
    requests.filter((u) => u.endsWith("u2netp.onnx")).length,
    1,
    "verified cached weights should serve the second run",
  );
  assert.equal(
    await studio.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    true,
  );
  const smaller = await sharp(fixture).resize(240, 180).png().toBuffer();
  await page.locator("#fixture").setInputFiles([
    { name: "large.png", mimeType: "image/png", buffer: fixture },
    { name: "small.png", mimeType: "image/png", buffer: smaller },
  ]);
  await studio
    .getByRole("button", { name: "Remove backgrounds (2)" })
    .waitFor();
  await studio.getByRole("button", { name: "Remove backgrounds (2)" }).click();
  await studio.getByRole("button", { name: "Cancel batch" }).click();
  await studio
    .getByRole("button", { name: "Remove backgrounds (2)" })
    .waitFor();
  await page.evaluate(() => {
    window.aiWorkerEvents.length = 0;
  });
  const [archive] = await Promise.all([
    page.waitForEvent("download"),
    studio.getByRole("button", { name: "Remove backgrounds (2)" }).click(),
  ]);
  assert.equal(archive.suggestedFilename(), "utlio-transparent-cutouts.zip");
  const entries = unzipSync(await readFile(await archive.path()));
  assert.deepEqual(Object.keys(entries), [
    "001-large-cutout.png",
    "002-small-cutout.png",
  ]);
  for (const [index, bytes] of Object.values(entries).entries()) {
    const width = index ? 240 : 480,
      height = index ? 180 : 360;
    const m = await sharp(bytes).metadata();
    assert.equal(m.width, width);
    assert.equal(m.height, height);
    assert.ok((await pixel(bytes, 3, 3))[3] < 45);
    assert.ok((await pixel(bytes, width / 2, height / 2))[3] > 210);
  }
  const events = await page.evaluate(() => window.aiWorkerEvents);
  for (const e of [
    "created",
    "Preparing local AI engine",
    "released",
    "terminated",
  ])
    assert.equal(events.filter((i) => i === e).length, 1, e);
  assert.equal(events.filter((i) => i === "Finding the subject").length, 2);
  console.log(
    "Batch cancel/retry and two ordered full-size transparent PNGs passed. One inference session, two neural runs, explicit session release and worker termination verified.",
  );
  if (process.env.UTLIO_TEST_PHOTO) {
    await page.locator("#fixture").setInputFiles(process.env.UTLIO_TEST_PHOTO);
    await ready();
    await maskButton.click();
    const coverage = await c.evaluate((el) => {
      const d = el
        .getContext("2d")
        .getImageData(0, 0, el.width, el.height).data;
      let foreground = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 160) foreground++;
      return foreground / (d.length / 4);
    });
    assert.ok(coverage > 0.001 && coverage < 0.999);
    console.log("Photographic foreground coverage:", coverage);
  }
  if (process.env.UTLIO_TEST_DETAIL) {
    await studio.getByLabel("Subject detection model").selectOption("detail");
    await studio.getByRole("status").waitFor();
    const t = Date.now();
    await ready();
    console.log(
      "Detailed model download, inference and compositing:",
      Date.now() - t,
      "ms",
    );
    await maskButton.click();
    const alpha = await c.evaluate((el) => {
      const d = el
        .getContext("2d")
        .getImageData(0, 0, el.width, el.height).data;
      let count = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 128) count++;
      return count / (d.length / 4);
    });
    assert.ok(alpha > 0.001 && alpha < 0.999);
  }
  await page.goto("http://127.0.0.1:" + server.address().port + "/#chroma-key");
  await page.reload();
  await upload(fixture);
  await ready();
  await studio.getByLabel("Key color", { exact: true }).fill("#123061");
  await studio.getByLabel("Key tolerance").fill("20");
  await page.waitForTimeout(300);
  png = await exportFile();
  assert.equal((await pixel(png, 0, 0))[3], 0);
  assert.equal((await pixel(png, 240, 160))[3], 255);
  assert.deepEqual(errors, []);
  console.log(
    "Local neural inference, mask values, full-size PNG, transparent and solid backgrounds, keyboard brush, undo/redo, apply, cancellation, and cached inference passed.",
  );
} finally {
  await browser.close();
  server.close();
}
