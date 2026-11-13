import type { PDFDocumentProxy } from "pdfjs-dist";
import type { Worker as OCRWorker } from "tesseract.js";
import { zipSync } from "fflate";
import { isOcrTool, isImagePdfInput } from "./pdf-convert-tools";
import { csv, ebook, esc, pageText, textRows } from "./pdf-convert-office";
import type { TextPage } from "./pdf-convert-office";
import {
  createPDF,
  openPDF,
  rangePages,
  raster,
  blobFrom,
  imageFrames,
} from "./pdf-convert-input";
export type ConvertResult = {
  name: string;
  blob: Blob;
  text?: string;
  preview?: Blob;
  pages?: number;
  editable?: boolean;
};
export type ConvertSettings = {
  range: string;
  dpi: number;
  quality: number;
  lang: string;
};
type Status = (s: string) => void;
const pdfMime = "application/pdf";
function base(file: File) {
  return file.name.replace(/\.[^.]*$/, "");
}
const label = (n: number) => String(n).padStart(3, "0");
function packed(bytes: Uint8Array, mime: string) {
  return new Blob([new Uint8Array(bytes).buffer], { type: mime });
}
function abortable<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const stop = () => reject(new DOMException("Canceled", "AbortError"));
    signal.addEventListener("abort", stop, { once: true });
    promise
      .then(resolve, reject)
      .finally(() => signal.removeEventListener("abort", stop));
  });
}
async function ocr(
  file: File,
  slug: string,
  opt: ConvertSettings,
  signal: AbortSignal,
  status: Status,
): Promise<ConvertResult> {
  const { createWorker } = await import("tesseract.js");
  const { PDFDocument } = await import("pdf-lib");
  const searchable = [
      "scanned-pdf-to-searchable-pdf",
      "document-scanner",
    ].includes(slug),
    table = slug === "table-ocr",
    output = searchable ? await PDFDocument.create() : null;
  let worker: OCRWorker | undefined,
    doc: PDFDocumentProxy | undefined,
    phase = "",
    pages = 0,
    words = 0;
  const text: string[] = [],
    rows: string[][] = [];
  const lang = opt.lang.split("+").filter(Boolean);
  if (
    !lang.length ||
    lang.some((l) => !["eng", "hin", "kan", "mar"].includes(l))
  )
    throw new Error("Choose an installed OCR language.");
  const terminate = () => {
    if (worker) {
      const active = worker;
      worker = undefined;
      void active.terminate();
    }
  };
  signal.addEventListener("abort", terminate, { once: true });
  try {
    status("Loading local OCR engine");
    const started = createWorker(lang, 1, {
      workerPath: "/ocr-assets/worker.min.js",
      corePath: "/ocr-assets",
      langPath: "/ocr-assets",
      workerBlobURL: false,
      logger: (m) => {
        if (!signal.aborted)
          status(
            (phase ? phase + " · " : "") +
              m.status +
              " " +
              Math.round(m.progress * 100) +
              "%",
          );
      },
    });
    started.then(
      (w) => {
        if (signal.aborted) void w.terminate();
      },
      () => {},
    );
    worker = await abortable(started, signal);
    const scan = async (
      c: HTMLCanvasElement,
      p: number,
      width: number,
      height: number,
    ) => {
      phase = "Page " + p;
      status(phase + " · recognizing printed text");
      signal.throwIfAborted();
      const job = await abortable(
        worker!.recognize(
          c,
          { pdfTitle: base(file), pdfTextOnly: false },
          { text: true, blocks: table, pdf: searchable },
        ),
        signal,
      );
      const t = job.data.text.trim();
      text.push(t);
      words += t.length;
      pages++;
      if (table) {
        for (const block of job.data.blocks || [])
          for (const paragraph of block.paragraphs)
            for (const line of paragraph.lines) {
              const cells: string[] = [];
              let last = 0;
              for (const w of line.words) {
                if (
                  !cells.length ||
                  w.bbox.x0 - last > Math.max(10, (w.bbox.y1 - w.bbox.y0) * 1.1)
                )
                  cells.push(w.text);
                else cells[cells.length - 1] += " " + w.text;
                last = w.bbox.x1;
              }
              if (cells.length) rows.push([String(p), ...cells]);
            }
      }
      if (output && job.data.pdf) {
        const part = await PDFDocument.load(Uint8Array.from(job.data.pdf));
        const [pg] = await output.copyPages(part, [0]);
        const ox = pg.getWidth(),
          oy = pg.getHeight();
        pg.scale(width / ox, height / oy);
        output.addPage(pg);
      }
    };
    if ((await file.slice(0, 1024).text()).includes("%PDF-")) {
      doc = await openPDF(file);
      const selected = rangePages(opt.range, doc.numPages);
      if (selected.length > 100)
        throw new Error("Select at most 100 pages per OCR run.");
      for (const n of selected) {
        const pg = await doc.getPage(n),
          v = pg.getViewport({ scale: 1 });
        const dpi = Math.min(
          opt.dpi,
          72 * Math.sqrt(8_000_000 / (v.width * v.height)),
        );
        const c = await raster(doc, n, dpi, signal);
        try {
          await scan(c, n, v.width, v.height);
        } finally {
          c.width = c.height = 1;
        }
      }
    } else {
      let i = 0;
      for await (const c of imageFrames(file, signal)) {
        if (c.width * c.height > 12_000_000)
          throw new Error(
            "OCR images must be 12 megapixels or smaller. Resize the image first.",
          );
        await scan(c, ++i, c.width * 0.75, c.height * 0.75);
      }
    }
    if (!words)
      throw new Error(
        "No text was recognized. Try a sharper scan or choose the document language.",
      );
    const content = table ? csv(rows) : text.join("\n\n");
    if (output)
      return {
        name: base(file) + "-searchable.pdf",
        blob: packed(await output.save(), pdfMime),
        text: content,
        pages,
      };
    return {
      name: base(file) + "-ocr." + (table ? "csv" : "txt"),
      blob: new Blob([content], { type: table ? "text/csv" : "text/plain" }),
      text: content,
      editable: true,
      pages,
    };
  } finally {
    signal.removeEventListener("abort", terminate);
    terminate();
    await doc?.loadingTask.destroy();
  }
}
async function exportText(
  pages: TextPage[],
  fmt: string,
  name: string,
): Promise<ConvertResult> {
  const plain = pages.map(pageText).join("\n\n"),
    examples = plain.slice(0, 32000);
  if (!plain.trim())
    throw new Error(
      "These pages contain no selectable text. Use OCR PDF for scanned pages.",
    );
  if (fmt === "word") {
    const { Document, Paragraph, Packer } = await import("docx");
    const d = new Document({
      sections: pages.map((p) => ({
        children: p.rows.map((r) => new Paragraph({ text: r.join("\t") })),
      })),
    });
    return {
      name: name + ".docx",
      blob: await Packer.toBlob(d),
      text: examples,
    };
  }
  if (fmt === "excel") {
    const { Workbook } = await import("exceljs");
    const book = new Workbook();
    for (const p of pages) {
      const sheet = book.addWorksheet("Page " + p.number);
      sheet.addRows(p.rows);
      sheet.columns.forEach((col) => (col.width = 24));
    }
    return {
      name: name + ".xlsx",
      blob: packed(
        new Uint8Array(await book.xlsx.writeBuffer()),
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ),
      text: examples,
    };
  }
  if (fmt === "epub")
    return {
      name: name + ".epub",
      blob: packed(ebook(pages, name), "application/epub+zip"),
      text: examples,
    };
  let content = plain,
    ext = fmt,
    mime = "text/plain";
  if (fmt === "text") ext = "txt";
  else if (fmt === "csv") {
    content = csv(
      pages.flatMap((p) => p.rows.map((r) => [String(p.number), ...r])),
    );
    mime = "text/csv";
  } else if (fmt === "json") {
    content = JSON.stringify(pages, null, 2);
    mime = "application/json";
  } else if (fmt === "markdown") {
    content = pages
      .map((p) => "## Page " + p.number + "\n\n" + pageText(p))
      .join("\n\n");
    ext = "md";
    mime = "text/markdown";
  } else if (fmt === "html") {
    content =
      '<!doctype html><html lang="und"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
      esc(name) +
      "</title><main>" +
      pages
        .map(
          (p) =>
            "<section><h2>Page " +
            p.number +
            "</h2>" +
            p.rows.map((r) => "<p>" + esc(r.join(" ")) + "</p>").join("") +
            "</section>",
        )
        .join("") +
      "</main></html>";
    mime = "text/html";
  } else if (fmt === "rtf") {
    const rtf = (s: string) =>
      s
        .replace(/[\\{}\u0080-\uffff]/g, (c) =>
          c.charCodeAt(0) < 128
            ? "\\" + c
            : "\\u" +
              (c.charCodeAt(0) > 32767
                ? c.charCodeAt(0) - 65536
                : c.charCodeAt(0)) +
              "?",
        )
        .replace(/\n/g, "\\par\n")
        .replace(/\t/g, "\\tab ");
    content =
      "{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Arial;}}\\uc1\\f0\\fs22 " +
      pages.map((p) => rtf(pageText(p))).join("\\page ") +
      "}";
    mime = "application/rtf";
  }
  return {
    name: name + "." + ext,
    blob: new Blob([content], { type: mime }),
    text: content,
    editable: fmt === "text",
  };
}
export async function convertPDFTool(
  slug: string,
  files: File[],
  opt: ConvertSettings,
  signal: AbortSignal,
  status: Status,
): Promise<ConvertResult> {
  if (!files.length) throw new Error("Choose a file first.");
  if (
    files.length > 100 ||
    files.some((f) => f.size > 100 * 1048576) ||
    files.reduce((n, f) => n + f.size, 0) > 250 * 1048576
  )
    throw new Error(
      "Use at most 100 files, 100 MiB each and 250 MiB per batch.",
    );
  const file = files[0],
    name = base(file);
  signal.throwIfAborted();
  if (isOcrTool(slug)) return ocr(file, slug, opt, signal, status);
  if (slug.endsWith("-to-pdf"))
    return {
      name: name + ".pdf",
      blob: await createPDF(
        files,
        slug.slice(0, -7),
        isImagePdfInput(slug),
        signal,
        status,
      ),
    };
  const fmt = slug.slice(7),
    doc = await openPDF(file);
  try {
    const selected = rangePages(opt.range, doc.numPages);
    if (selected.length > 350)
      throw new Error("Choose at most 350 pages per export.");
    if (["jpg", "png", "webp", "tiff", "svg", "powerpoint"].includes(fmt)) {
      const deck =
        fmt === "powerpoint"
          ? new (await (
              await import("./pdf-convert-pptx")
            ).browserPowerPoint())()
          : null;
      const entries: Record<string, Uint8Array> = {};
      let preview: Blob | undefined,
        first: Blob | undefined,
        total = 0;
      for (const n of selected) {
        status("Rendering page " + n + " of " + doc.numPages);
        signal.throwIfAborted();
        const c = await raster(doc, n, opt.dpi, signal);
        try {
          let blob: Blob;
          if (fmt === "tiff") {
            const u = await import("utif");
            const r = c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
            blob = new Blob([u.encodeImage(r.data.buffer, c.width, c.height)], {
              type: "image/tiff",
            });
          } else if (fmt === "svg") {
            blob = new Blob(
              [
                '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="' +
                  c.width +
                  '" height="' +
                  c.height +
                  '" viewBox="0 0 ' +
                  c.width +
                  " " +
                  c.height +
                  '"><image width="' +
                  c.width +
                  '" height="' +
                  c.height +
                  '" xlink:href="' +
                  c.toDataURL("image/png") +
                  '"/></svg>',
              ],
              { type: "image/svg+xml" },
            );
          } else
            blob = await blobFrom(
              c,
              fmt === "jpg" || deck
                ? "image/jpeg"
                : fmt === "webp"
                  ? "image/webp"
                  : "image/png",
              opt.quality / 100,
            );
          if (!preview)
            preview =
              fmt === "tiff" || fmt === "svg" ? await blobFrom(c) : blob;
          total += blob.size;
          if (total > 250 * 1048576)
            throw new Error(
              "Output exceeds 250 MiB. Choose fewer pages or a lower resolution.",
            );
          if (deck) {
            const width = 10,
              height = 7.5;
            deck.defineLayout({ name: "UTLIO_PAGE", width, height });
            deck.layout = "UTLIO_PAGE";
            const scale = Math.min(width / c.width, height / c.height);
            const slide = deck.addSlide();
            slide.addImage({
              data: c.toDataURL("image/jpeg", opt.quality / 100),
              x: (width - c.width * scale) / 2,
              y: (height - c.height * scale) / 2,
              w: c.width * scale,
              h: c.height * scale,
            });
          } else if (selected.length === 1) first = blob;
          else
            entries["page-" + label(n) + "." + fmt] = new Uint8Array(
              await blob.arrayBuffer(),
            );
        } finally {
          c.width = c.height = 1;
        }
      }
      signal.throwIfAborted();
      if (deck)
        return {
          name: name + ".pptx",
          blob: (await deck.write({ outputType: "blob" })) as Blob,
          preview,
          pages: selected.length,
        };
      return {
        name: name + (first ? "." + fmt : "-pages.zip"),
        blob:
          first || packed(zipSync(entries, { level: 0 }), "application/zip"),
        preview,
        pages: selected.length,
      };
    }
    const pages: TextPage[] = [];
    for (const n of selected) {
      status("Reading text on page " + n + " of " + doc.numPages);
      signal.throwIfAborted();
      const page = await doc.getPage(n),
        content = await page.getTextContent();
      pages.push({
        number: n,
        rows: textRows(content.items.filter((i) => "str" in i)),
      });
      page.cleanup();
    }
    return { ...(await exportText(pages, fmt, name)), pages: selected.length };
  } finally {
    await doc.loadingTask.destroy();
  }
}
