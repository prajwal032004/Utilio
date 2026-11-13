import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { wavHeader, pcm16 } from "../public/image-engine/wav.mjs";
const rate = 8000,
  samples = rate;
const bytes = Buffer.concat([
  Buffer.from(wavHeader(samples, 1, rate)),
  Buffer.from(
    pcm16([
      Float32Array.from({ length: samples }, (_, i) => Math.sin(i * 0.4) * 0.5),
    ]),
  ),
]);
const base = process.env.UTLIO_MEDIA_TEST_BASE;
if (!base)
  throw new Error(
    "Set UTLIO_MEDIA_TEST_BASE to the directory containing both media routes.",
  );
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(30000);
  await page.goto(base + "/trim-audio/");
  const ie = page.locator(".ie");
  await ie
    .locator("input[type=file]")
    .setInputFiles({ name: "tone.wav", mimeType: "audio/wav", buffer: bytes });
  await ie.getByLabel("Start time in seconds").fill("0.2");
  await ie.getByLabel("End time in seconds").fill("0.5");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    ie.getByRole("button", { name: "Download WAV" }).click(),
  ]);
  const out = await readFile(await download.path());
  assert.equal(out.toString("ascii", 0, 4), "RIFF");
  const channels = out.readUInt16LE(22),
    sampleRate = out.readUInt32LE(24);
  assert.equal(channels, 1);
  assert.ok(
    Math.abs(out.readUInt32LE(40) / (2 * channels * sampleRate) - 0.3) < 0.001,
  );
  console.log('Audio export passed');
  await page.goto(base + "/video-frame/");
  const encoded = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 96;
    canvas.height = 64;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "red";
    ctx.fillRect(0, 0, 96, 64);
    const stream = canvas.captureStream(15);
    const rec = new MediaRecorder(stream, {
      mimeType: "video/webm;codecs=vp8",
    });
    const data = [];
    const done = new Promise((r) => {
      rec.ondataavailable = (e) => data.push(e.data);
      rec.onstop = () => r(new Blob(data, { type: "video/webm" }));
    });
    rec.start();
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 ? "blue" : "red";
      ctx.fillRect(0, 0, 96, 64);
      await new Promise((r) => setTimeout(r, 70));
    }
    rec.stop();
    const blob = await done;
    stream.getTracks().forEach((t) => t.stop());
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  await ie
    .locator("input[type=file]")
    .setInputFiles({
      name: "clip.webm",
      mimeType: "video/webm",
      buffer: Buffer.from(encoded),
    });
  await ie.getByRole("button", { name: "Capture current frame" }).click();
  const [png] = await Promise.all([
    page.waitForEvent("download"),
    ie.getByRole("button", { name: /Download frame/ }).click(),
  ]);
  const image = await readFile(await png.path());
  assert.equal(image.readUInt32BE(16), 96);
  assert.equal(image.readUInt32BE(20), 64);
  console.log(
    "Media workspace passed WAV trimming/export sample duration and local video PNG frame capture.",
  );
} finally {
  await browser.close();
}
