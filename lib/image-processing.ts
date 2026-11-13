import { imageMetadata } from "../public/image-engine/metadata.mjs";
export type Crop = { x: number; y: number; w: number; h: number };
export type ImageOptions = {
  crop: Crop;
  turn: number;
  maxEdge: number;
  format: string;
  quality: number;
  watermark: string;
  frame?: import("./image-presets").OutputFrame;
  grade?: import("./photo-settings").PhotoGrade;
};
export type ImageResult = { blob: Blob; width: number; height: number };
export type ImageAsset = {
  id: string;
  file: File;
  url: string;
  thumbnail: string;
  width: number;
  height: number;
  type: string;
  metadata: Record<string, string | number>;
};
export const fullCrop: Crop = { x: 0, y: 0, w: 100, h: 100 };
export const defaults: ImageOptions = {
  crop: fullCrop,
  turn: 0,
  maxEdge: 0,
  format: "original",
  quality: 85,
  watermark: "",
};
const renderer = () => import("../public/image-engine/renderer.mjs");
export function imageBytes(n: number) {
  return n >= 1048576
    ? (n / 1048576).toFixed(1) + " MB"
    : Math.max(1, Math.round(n / 1024)) + " KB";
}
export async function loadImage(file: File): Promise<ImageAsset> {
  if (file.size > 64 * 1048576)
    throw new Error("Please use an image smaller than 64 MB.");
  const type = (await renderer()).signature(
    new Uint8Array(await file.slice(0, 12).arrayBuffer()),
  );
  if (!type)
    throw new Error("Choose a PNG, JPEG, WebP, GIF, BMP or AVIF image.");
  const metadata = imageMetadata(
    new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer()),
  );
  if (Number(metadata.width) * Number(metadata.height) > 48_000_000)
    throw new Error("This image exceeds the 48-megapixel editing limit.");
  const url = URL.createObjectURL(file);
  const source = new Image();
  try {
    source.src = url;
    await source.decode();
    const width = source.naturalWidth,
      height = source.naturalHeight;
    if (width * height > 48_000_000)
      throw new Error("This image exceeds the 48-megapixel editing limit.");
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 128 / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is unavailable in this browser.");
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const thumbnail = canvas.toDataURL();
    canvas.width = 1;
    canvas.height = 1;
    return {
      id: crypto.randomUUID(),
      file,
      url,
      thumbnail,
      width,
      height,
      type,
      metadata,
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}
export async function processImage(
  file: File,
  options: ImageOptions,
  signal?: AbortSignal,
  report?: (percent: number, label: string) => void,
): Promise<ImageResult> {
  signal?.throwIfAborted();
  if (
    typeof Worker !== "undefined" &&
    typeof OffscreenCanvas !== "undefined" &&
    typeof createImageBitmap !== "undefined"
  ) {
    const worker = new Worker("/image-engine/worker.mjs", { type: "module" });
    let abort: (() => void) | undefined;
    try {
      return await new Promise<ImageResult>((resolve, reject) => {
        abort = () => reject(new DOMException("Preview changed", "AbortError"));
        signal?.addEventListener("abort", abort, { once: true });
        worker.onmessage = ({ data }) => {
          if (Number.isFinite(data.progress)) {
            report?.(data.progress, data.label);
            return;
          }
          if (data.error) reject(new Error(data.error));
          else resolve(data.result);
        };
        worker.onerror = () =>
          reject(
            new Error(
              "The image worker could not start. Reload the workspace and try again.",
            ),
          );
        worker.postMessage({ file, options });
      });
    } finally {
      worker.terminate();
      if (abort) signal?.removeEventListener("abort", abort);
    }
  }
  const result = await (await renderer()).renderFile(file, options, report);
  signal?.throwIfAborted();
  return result;
}
export function outputName(name: string, mime: string) {
  return (
    name.replace(/\.[^.]+$/, "").replace(/[<>:"/\\|?*\x00-\x1f]/g, "-") +
    "-utlio." +
    (mime === "image/jpeg" ? "jpg" : mime.split("/")[1])
  );
}
export function downloadImage(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
