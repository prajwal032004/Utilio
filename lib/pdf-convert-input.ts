import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PDFDocument, PDFFont } from "pdf-lib";
import { importText } from "./pdf-convert-office";
export async function openPDF(file: File) {
  if (!(await file.slice(0, 1024).text()).includes("%PDF-"))
    throw new Error("A valid PDF header is required.");
  const api = await import("pdfjs-dist");
  api.GlobalWorkerOptions.workerSrc = "/pdf-assets/pdf.worker.min.mjs";
  const task = api.getDocument({
    data: await file.arrayBuffer(),
    cMapUrl: "/pdf-assets/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "/pdf-assets/standard_fonts/",
    wasmUrl: "/pdf-assets/wasm/",
    iccUrl: "/pdf-assets/iccs/",
    enableXfa: false,
  });
  try {
    return await task.promise;
  } catch (e) {
    await task.destroy();
    throw e;
  }
}
export function rangePages(range: string, count: number) {
  const all = () => Array.from({ length: count }, (_, i) => i + 1);
  if (!range.trim()) return all();
  const nums = new Set<number>();
  for (const token of range.split(",")) {
    const m = token.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!m) throw new Error("Enter pages such as 1, 3-5.");
    const a = +m[1],
      b = +(m[2] || m[1]);
    if (a < 1 || b < a || b > count)
      throw new Error(
        "Page range lies outside this " + count + "-page document.",
      );
    for (let n = a; n <= b; n++) nums.add(n);
  }
  return [...nums];
}
export function canvasFor(w: number, h: number) {
  if (!w || !h || w * h > 48_000_000 || w > 32767 || h > 32767)
    throw new Error("Image exceeds the 48 MP or 32,767-pixel edge limit.");
  const c = document.createElement("canvas");
  c.width = Math.round(w);
  c.height = Math.round(h);
  return c;
}
export const blobFrom = (
  canvas: HTMLCanvasElement,
  mime = "image/png",
  quality = 0.9,
) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) =>
        b && b.type === mime
          ? resolve(b)
          : reject(new Error("Your browser cannot encode " + mime + ".")),
      mime,
      quality,
    ),
  );
export async function raster(
  doc: PDFDocumentProxy,
  num: number,
  dpi: number,
  signal: AbortSignal,
) {
  const pg = await doc.getPage(num),
    v = pg.getViewport({ scale: dpi / 72 }),
    c = canvasFor(Math.ceil(v.width), Math.ceil(v.height));
  const task = pg.render({ canvas: c, viewport: v, background: "white" });
  const cancel = () => task.cancel();
  signal.addEventListener("abort", cancel, { once: true });
  try {
    signal.throwIfAborted();
    await task.promise;
    return c;
  } catch (e) {
    c.width = c.height = 1;
    throw e;
  } finally {
    signal.removeEventListener("abort", cancel);
    pg.cleanup();
  }
}
export async function* imageFrames(
  file: File,
  signal: AbortSignal,
): AsyncGenerator<HTMLCanvasElement> {
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  const tif =
    (head[0] === 73 && head[1] === 73 && head[2] === 42) ||
    (head[0] === 77 && head[1] === 77 && head[3] === 42);
  if (tif) {
    const u = await import("utif");
    const bytes = await file.arrayBuffer(),
      dirs = u.decode(bytes).filter((d) => d.t256 && d.t257);
    if (!dirs.length || dirs.length > 150)
      throw new Error("Expected 1–150 readable TIFF frames.");
    for (const d of dirs) {
      signal.throwIfAborted();
      const c = canvasFor(d.t256![0], d.t257![0]);
      try {
        u.decodeImage(bytes, d);
        const raw = u.toRGBA8(d),
          im = new ImageData(new Uint8ClampedArray(raw), c.width, c.height);
        c.getContext("2d")!.putImageData(im, 0, 0);
        delete d.data;
        yield c;
      } finally {
        c.width = c.height = 1;
      }
    }
    return;
  }
  const graphic = file.name.toLowerCase().endsWith(".svg")
    ? new Blob([file], { type: "image/svg+xml" })
    : file;
  const url = URL.createObjectURL(graphic),
    im = new Image();
  im.src = url;
  let c: HTMLCanvasElement | undefined;
  try {
    await im.decode();
    signal.throwIfAborted();
    c = canvasFor(im.naturalWidth, im.naturalHeight);
    c.getContext("2d")!.drawImage(im, 0, 0);
    yield c;
  } catch (e) {
    signal.throwIfAborted();
    if (!im.naturalWidth)
      throw new Error(
        "Your browser could not decode " +
          file.name +
          "." +
          (/\.hei[cf]$/i.test(file.name)
            ? " HEIC requires a native HEIC decoder."
            : ""),
      );
    throw e;
  } finally {
    URL.revokeObjectURL(url);
    im.removeAttribute("src");
    if (c) c.width = c.height = 1;
  }
}
async function writeText(doc: PDFDocument, ch: string[], signal: AbortSignal) {
  const fontkit = (await import("@pdf-lib/fontkit")).default;
  doc.registerFontkit(fontkit);
  const files = [
    "noto-sans-latin-400-normal.woff",
    "noto-sans-devanagari-devanagari-400-normal.woff",
    "noto-sans-kannada-kannada-400-normal.woff",
  ];
  const fonts: PDFFont[] = [],
    sets: Set<number>[] = [];
  for (const f of files) {
    const r = await fetch("/ocr-assets/" + f, { signal });
    if (!r.ok) throw new Error("Local document fonts are unavailable.");
    const font = await doc.embedFont(await r.arrayBuffer(), { subset: true });
    fonts.push(font);
    sets.push(new Set(font.getCharacterSet()));
  }
  for (const text of ch) {
    let page = doc.addPage([595.28, 841.89]),
      x = 42,
      y = 790;
    const next = () => {
      x = 42;
      y -= 17;
      if (y < 45) {
        page = doc.addPage([595.28, 841.89]);
        y = 790;
      }
    };
    for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
      for (const word of line.trim().split(/\s+/)) {
        if (!word) continue;
        let idx = sets.findIndex((set) =>
          [...word].every((c) => set.has(c.codePointAt(0)!)),
        );
        if (idx < 0) {
          throw new Error(
            "The embedded fonts support Latin, Devanagari, and Kannada. This document contains an unsupported script or symbol.",
          );
        }
        const font = fonts[idx],
          width = font.widthOfTextAtSize(word, 11);
        if (x + width > 553 && x > 42) next();
        if (width > 511) {
          for (const c of word) {
            const cw = font.widthOfTextAtSize(c, 11);
            if (x + cw > 553) next();
            page.drawText(c, { x, y, size: 11, font });
            x += cw;
          }
          x += 3;
        } else {
          page.drawText(word, { x, y, size: 11, font });
          x += width + 3;
        }
      }
      next();
      signal.throwIfAborted();
      if (doc.getPageCount() > 700)
        throw new Error(
          "Text layout exceeds 700 pages. Choose a shorter document.",
        );
    }
  }
}
export async function createPDF(
  files: File[],
  type: string,
  isImage: boolean,
  signal: AbortSignal,
  status: (s: string) => void,
) {
  const { PDFDocument } = await import("pdf-lib"),
    doc = await PDFDocument.create();
  if (isImage) {
    for (const [i, file] of files.entries()) {
      status("Adding image " + (i + 1) + " of " + files.length);
      for await (const c of imageFrames(file, signal)) {
        const png = await doc.embedPng(await (await blobFrom(c)).arrayBuffer());
        const scale = Math.min(0.75, 14400 / Math.max(c.width, c.height));
        const w = c.width * scale,
          h = c.height * scale;
        doc.addPage([w, h]).drawImage(png, { x: 0, y: 0, width: w, height: h });
      }
    }
  } else {
    const ch = await importText(files[0], type);
    if (!ch.some((c) => c.trim()))
      throw new Error(
        "No readable document text was found. Image-only Office documents need an image export first.",
      );
    if (ch.join("").length > 1500000)
      throw new Error("Text exceeds the 1.5-million-character layout limit.");
    status("Laying out document text");
    await writeText(doc, ch, signal);
  }
  signal.throwIfAborted();
  return new Blob([new Uint8Array(await doc.save()).buffer], {
    type: "application/pdf",
  });
}
