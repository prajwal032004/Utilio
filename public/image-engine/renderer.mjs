import { gradePixels } from "./grade.mjs";
// Shared by the module worker and the main-thread Canvas fallback.
export const pixelLimit = 48_000_000;
export function geometry(w, h, options) {
  const c = options.crop;
  const x = Math.max(0, Math.min(w - 1, Math.round((w * c.x) / 100)));
  const y = Math.max(0, Math.min(h - 1, Math.round((h * c.y) / 100)));
  const sw = Math.max(1, Math.min(w - x, Math.round((w * c.w) / 100)));
  const sh = Math.max(1, Math.min(h - y, Math.round((h * c.h) / 100)));
  const odd = options.turn % 2 !== 0;
  const rw = odd ? sh : sw,
    rh = odd ? sw : sh;
  const scale = options.maxEdge
    ? Math.min(1, options.maxEdge / Math.max(rw, rh))
    : 1;
  return {
    x,
    y,
    sw,
    sh,
    width: Math.max(1, Math.round(rw * scale)),
    height: Math.max(1, Math.round(rh * scale)),
  };
}

export function signature(bytes) {
  if (bytes.length < 12) return "";
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => bytes[i] === n))
    return "image/png";
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255)
    return "image/jpeg";
  if (
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  )
    return "image/webp";
  const head = String.fromCharCode(...bytes.slice(0, 6));
  if (head === "GIF87a" || head === "GIF89a") return "image/gif";
  if (bytes[0] === 66 && bytes[1] === 77) return "image/bmp";
  if (
    String.fromCharCode(...bytes.slice(4, 8)) === "ftyp" &&
    ["avif", "avis"].includes(String.fromCharCode(...bytes.slice(8, 12)))
  )
    return "image/avif";
  return "";
}

export async function renderFile(file, options, report = () => {}) {
  let source, url, frame;
  try {
    if (typeof createImageBitmap === "function") {
      try {
        source = await createImageBitmap(file);
      } catch (error) {
        if (typeof Image === "undefined") throw error;
      }
    }
    if (!source) {
      if (typeof Image === "undefined")
        throw new Error("Image decoding is unavailable.");
      url = URL.createObjectURL(file);
      source = new Image();
      source.src = url;
      await source.decode();
    }
    if (source.width * source.height > pixelLimit)
      throw new Error("This image exceeds the 48-megapixel editing limit.");
    report(25, "Preparing canvas");
    const g = geometry(source.width, source.height, options);
    const output = options.frame;
    let dw = g.width,
      dh = g.height;
    if (output) {
      if (
        !Number.isInteger(output.width) ||
        !Number.isInteger(output.height) ||
        output.width < 1 ||
        output.height < 1 ||
        output.width * output.height > pixelLimit
      )
        throw Error("Use a canvas between 1 pixel and 48 megapixels.");
      const k = (output.fit === "cover" ? Math.max : Math.min)(
        output.width / dw,
        output.height / dh,
      );
      dw *= k;
      dh *= k;
      g.width = output.width;
      g.height = output.height;
    }
    const mime =
      options.format === "original"
        ? await file
            .slice(0, 12)
            .arrayBuffer()
            .then((b) => signature(new Uint8Array(b)))
        : options.format;
    if (typeof OffscreenCanvas !== "undefined")
      frame = new OffscreenCanvas(g.width, g.height);
    else {
      frame = document.createElement("canvas");
      frame.width = g.width;
      frame.height = g.height;
    }
    const ctx = frame.getContext("2d");
    if (!ctx)
      throw new Error(
        "This browser could not allocate the image canvas. Try a smaller size.",
      );
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    if (mime === "image/jpeg" || output?.fit === "contain") {
      ctx.fillStyle = output?.color || "#ffffff";
      ctx.fillRect(0, 0, g.width, g.height);
    }
    ctx.save();
    ctx.translate(g.width / 2, g.height / 2);
    ctx.scale(options.grade?.flipX ? -1 : 1, options.grade?.flipY ? -1 : 1);
    const angle = ((options.grade?.straighten || 0) * Math.PI) / 180;
    if (angle) {
      const c = Math.abs(Math.cos(angle)),
        s = Math.abs(Math.sin(angle));
      const zoom = Math.max(
        c + (g.width / g.height) * s,
        c + (g.height / g.width) * s,
      );
      ctx.scale(zoom, zoom);
    }
    ctx.rotate((options.turn * Math.PI) / 2 + angle);
    if (options.turn % 2) [dw, dh] = [dh, dw];
    ctx.drawImage(source, g.x, g.y, g.sw, g.sh, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
    report(50, "Applying edits");
    if (
      options.grade &&
      Object.entries(options.grade).some(
        ([k, v]) =>
          !["flipX", "flipY", "straighten", "strength"].includes(k) &&
          v &&
          v !== "Original",
      )
    ) {
      const pixels = ctx.getImageData(0, 0, g.width, g.height);
      ctx.putImageData(gradePixels(pixels, options.grade), 0, 0);
    }
    if (options.watermark.trim()) {
      const sz = Math.max(1, Math.round(Math.min(g.width, g.height) * 0.046));
      const pad = Math.round(sz * 0.8);
      ctx.font = "600 " + sz + "px sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.shadowColor = "rgba(0,0,0,.8)";
      ctx.shadowBlur = Math.max(1, sz / 6);
      ctx.fillStyle = "rgba(255,255,255,.93)";
      ctx.fillText(
        options.watermark,
        g.width - pad,
        g.height - pad,
        Math.max(1, g.width - 2 * pad),
      );
    }
    report(80, "Encoding preview");
    const blob = frame.convertToBlob
      ? await frame.convertToBlob({
          type: mime,
          quality: options.quality / 100,
        })
      : await new Promise((resolve, reject) =>
          frame.toBlob(
            (b) =>
              b
                ? resolve(b)
                : reject(
                    new Error("Image encoding failed. Try a smaller image."),
                  ),
            mime,
            options.quality / 100,
          ),
        );
    if (blob.type !== mime)
      throw new Error(
        "Your browser cannot export this format. Choose PNG or JPEG.",
      );
    return { blob, width: g.width, height: g.height };
  } finally {
    source?.close?.();
    if (url) URL.revokeObjectURL(url);
    if (frame) {
      frame.width = 1;
      frame.height = 1;
    }
  }
}
