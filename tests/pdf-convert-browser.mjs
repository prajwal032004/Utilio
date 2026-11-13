import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { PDFDocument, StandardFonts } from "pdf-lib";
import sharp from "sharp";
import { chromium } from "playwright";
import { unzipSync, strFromU8 } from "fflate";

const root = fileURLToPath(new URL("../", import.meta.url));
const built = await build({
  bundle: true,
  write: false,
  outdir: "scratch",
  format: "esm",
  platform: "browser",
  target: "es2022",
  stdin: {
    resolveDir: root,
    contents:
      "import {convertPDFTool} from './lib/pdf-convert-engine';import {openPDF} from './lib/pdf-convert-input';window.convert=convertPDFTool;window.readPDF=openPDF;",
    loader: "ts",
  },
});
const pkg = built.outputFiles.find((f) => f.path.endsWith(".js")).text;
const server = createServer((req, res) => {
  if (req.url === "/") {
    res.setHeader("Content-Type", "text/html");
    res.end(
      '<html><title>UTLIO PDF conversion QA</title><script type="module" src="/test.mjs"></script></html>',
    );
  } else if (req.url === "/test.mjs") {
    res.setHeader("Content-Type", "text/javascript");
    res.end(pkg);
  } else if (
    /^\/(ocr-assets|pdf-assets)\/[\w./-]+$/.test(req.url) &&
    !req.url.includes("..")
  ) {
    res.setHeader(
      "Content-Type",
      /\.m?js$/.test(req.url)
        ? "text/javascript"
        : req.url.endsWith(".wasm")
          ? "application/wasm"
          : "application/octet-stream",
    );
    createReadStream(root + "public" + req.url)
      .on("error", () => {
        res.statusCode = 404;
        res.end();
      })
      .pipe(res);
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
  const page = await browser.newPage();
  const external = [];
  page.on("request", (r) => {
    if (/^https?:/.test(r.url()) && !r.url().startsWith("http://127.0.0.1:"))
      external.push(r.url());
  });
  page.on("pageerror", (e) => console.error("Browser error", e.message));
  await page.goto("http://127.0.0.1:" + server.address().port);
  await page.waitForFunction(() => !!window.convert);
  const pdf = await PDFDocument.create(),
    font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const text of ["Invoice subtotal", "Second section"]) {
    const p = pdf.addPage([430, 300]);
    p.drawText(text, { x: 35, y: 220, size: 24, font });
    p.drawText("Total", { x: 35, y: 170, size: 14, font });
    p.drawText("143.50", { x: 200, y: 170, size: 14, font });
  }
  const inPDF = Buffer.from(await pdf.save());
  const scan = await sharp(
    Buffer.from(
      '<svg width="1100" height="260"><rect width="1100" height="260" fill="white"/><text x="65" y="155" font-family="Arial" font-size="78" fill="black">INVOICE TOTAL 143</text></svg>',
    ),
  )
    .png()
    .toBuffer();
  async function run(slug, name, bytes, range = "1", lang = "eng") {
    const data = await page.evaluate(
      async ({ slug, name, b64, range, lang }) => {
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)),
          f = new File([bytes], name);
        const out = await window.convert(
          slug,
          [f],
          { dpi: 96, quality: 85, range, lang },
          new AbortController().signal,
          () => {},
        );
        const encoded = await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(r.result.split(",")[1]);
          r.onerror = reject;
          r.readAsDataURL(out.blob);
        });
        return { name: out.name, bytes: encoded, text: out.text };
      },
      { slug, name, b64: Buffer.from(bytes).toString("base64"), range, lang },
    );
    return { ...data, bytes: Buffer.from(data.bytes, "base64") };
  }
  async function textOf(bytes) {
    return page.evaluate(async (b64) => {
      const data = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)),
        d = await window.readPDF(new File([data], "test.pdf"));
      try {
        const p = await d.getPage(1);
        return (await p.getTextContent()).items.map((i) => i.str).join(" ");
      } finally {
        await d.loadingTask.destroy();
      }
    }, Buffer.from(bytes).toString("base64"));
  }
  const outputs = {};
  for (const fmt of [
    "jpg",
    "png",
    "webp",
    "tiff",
    "text",
    "html",
    "word",
    "excel",
    "powerpoint",
    "csv",
    "json",
    "markdown",
    "epub",
    "rtf",
    "svg",
  ]) {
    const o = await run("pdf-to-" + fmt, "invoice.pdf", inPDF);
    outputs[fmt] = o;
    if (["jpg", "png", "webp", "tiff"].includes(fmt))
      assert.equal((await sharp(o.bytes).metadata()).width, 574);
    else if (["word", "excel", "powerpoint", "epub"].includes(fmt)) {
      const entries = Object.keys(unzipSync(o.bytes));
      assert.ok(entries.length > 3);
      if (fmt === "powerpoint")
        assert.ok(entries.includes("ppt/slides/slide1.xml"));
    } else if (fmt === "svg") assert.match(o.bytes.toString(), /<image/);
    else assert.match(o.bytes.toString(), /Invoice subtotal/);
    console.log("Passed PDF to", fmt);
  }
  const zipped = await run("pdf-to-png", "two.pdf", inPDF, "1-2");
  assert.deepEqual(Object.keys(unzipSync(zipped.bytes)), [
    "page-001.png",
    "page-002.png",
  ]);
  for (const fmt of [
    "jpg",
    "png",
    "webp",
    "tiff",
    "svg",
    "html",
    "txt",
    "markdown",
    "csv",
    "word",
    "excel",
    "epub",
  ]) {
    const o = await run(
      fmt + "-to-pdf",
      "document." +
        ({ word: "docx", excel: "xlsx", markdown: "md" }[fmt] || fmt),
      fmt === "txt" ? outputs.text.bytes : outputs[fmt].bytes,
    );
    assert.ok((await PDFDocument.load(o.bytes)).getPageCount() > 0);
    if (
      ["html", "txt", "markdown", "csv", "word", "excel", "epub"].includes(fmt)
    )
      assert.match(await textOf(o.bytes), /Invoice subtotal/);
    console.log("Passed", fmt, "to PDF");
  }
  const pptx = unzipSync(outputs.powerpoint.bytes);
  const slide = strFromU8(pptx["ppt/slides/slide1.xml"]).replace(
    "</p:spTree>",
    "<p:sp><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:t>Presentation content</a:t></a:r></a:p></p:txBody></p:sp></p:spTree>",
  );
  const { zipSync, strToU8 } = await import("fflate");
  pptx["ppt/slides/slide1.xml"] = strToU8(slide);
  const imported = await run("powerpoint-to-pdf", "slides.pptx", zipSync(pptx));
  assert.match(await textOf(imported.bytes), /Presentation content/);
  const imagePDF = await run("png-to-pdf", "scan.png", scan);
  const ocr = await run("ocr-pdf", "scanned.pdf", imagePDF.bytes);
  assert.match(ocr.text, /INVOICE TOTAL 143/i);
  const searchable = await run(
    "scanned-pdf-to-searchable-pdf",
    "scanned.pdf",
    imagePDF.bytes,
  );
  assert.match(await textOf(searchable.bytes), /INVOICE\s*TOTAL\s*143/i);
  const table = await run("table-ocr", "scan.png", scan);
  assert.match(table.text, /INVOICE/i);
  assert.deepEqual(external, []);
  console.log(
    "Office, TIFF, EPUB, PDF text and image conversions, OCR transcript, searchable text layer, table OCR and same-origin-only processing passed.",
  );
} finally {
  await browser.close();
  server.close();
}
