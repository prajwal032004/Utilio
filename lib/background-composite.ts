export type Stroke = {
  points: { x: number; y: number }[];
  width: number;
  restore: boolean;
};
export type Background = {
  kind: "transparent" | "solid" | "image" | "gradient" | "blur";
  color: string;
  second: string;
  blur: number;
  angle: number;
  image: HTMLImageElement | null;
};
export const modelEdge = 320;
export function frame(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}
export function maskCanvas(
  mask: Uint8ClampedArray,
  w = modelEdge,
  h = modelEdge,
) {
  const c = frame(w, h),
    ctx = c.getContext("2d")!;
  const pixels = ctx.createImageData(w, h);
  for (let i = 0; i < mask.length; i++) {
    const j = i * 4;
    pixels.data[j] = pixels.data[j + 1] = pixels.data[j + 2] = 255;
    pixels.data[j + 3] = mask[i];
  }
  ctx.putImageData(pixels, 0, 0);
  return c;
}
export function paint(
  ctx: CanvasRenderingContext2D,
  stroke: Stroke,
  w: number,
  h: number,
) {
  const points = stroke.points;
  if (!points.length) return;
  const width = Math.max(1, Math.min(w, h) * stroke.width);
  ctx.save();
  ctx.globalCompositeOperation = stroke.restore
    ? "source-over"
    : "destination-out";
  ctx.fillStyle = "white";
  ctx.strokeStyle = "white";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = width;
  if (points.length === 1) {
    ctx.beginPath();
    ctx.arc(points[0].x * w, points[0].y * h, width / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(points[0].x * w, points[0].y * h);
    for (let i = 1; i < points.length; i++)
      ctx.lineTo(points[i].x * w, points[i].y * h);
    ctx.stroke();
  }
  ctx.restore();
}
export function composite(
  target: HTMLCanvasElement,
  source: HTMLImageElement,
  base: HTMLCanvasElement,
  strokes: Stroke[],
  background: Background,
  view: "result" | "mask" | "original",
) {
  const { width: w, height: h } = target,
    ctx = target.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);
  if (view === "original") {
    ctx.drawImage(source, 0, 0, w, h);
    return;
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(base, 0, 0, w, h);
  for (const stroke of strokes) paint(ctx, stroke, w, h);
  ctx.save();
  if (view === "mask") {
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.globalCompositeOperation = "source-in";
    ctx.drawImage(source, 0, 0, w, h);
    ctx.globalCompositeOperation = "destination-over";
    if (background.kind === "solid") {
      ctx.fillStyle = background.color;
      ctx.fillRect(0, 0, w, h);
    }
    if (background.kind === "gradient") {
      const rad = (background.angle * Math.PI) / 180,
        dx = Math.cos(rad),
        dy = Math.sin(rad),
        length = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
      const gradient = ctx.createLinearGradient(
        w / 2 - dx * length,
        h / 2 - dy * length,
        w / 2 + dx * length,
        h / 2 + dy * length,
      );
      gradient.addColorStop(0, background.color);
      gradient.addColorStop(1, background.second);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
    }
    if (background.kind === "blur") {
      // Use a bounded buffer and blur before upsampling to avoid huge full-resolution filter surfaces.
      const ratio = Math.min(1, 1200 / Math.max(w, h)),
        bw = Math.max(1, Math.round(w * ratio)),
        bh = Math.max(1, Math.round(h * ratio));
      const small = frame(bw, bh),
        sc = small.getContext("2d")!,
        radius = Math.max(1, (Math.min(bw, bh) * background.blur) / 100);
      const pad = Math.ceil(radius * 3);
      if (typeof sc.filter === "string") {
        sc.filter = "blur(" + radius + "px)";
        sc.drawImage(source, -pad, -pad, bw + 2 * pad, bh + 2 * pad);
      } else {
        const tiny = frame(
          Math.max(1, Math.round(bw / (radius * 2))),
          Math.max(1, Math.round(bh / (radius * 2))),
        );
        tiny.getContext("2d")!.drawImage(source, 0, 0, tiny.width, tiny.height);
        sc.drawImage(tiny, 0, 0, bw, bh);
        tiny.width = tiny.height = 1;
      }
      ctx.drawImage(small, 0, 0, w, h);
      small.width = small.height = 1;
    }
    if (background.kind === "image" && background.image) {
      const img = background.image,
        scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
      ctx.drawImage(
        img,
        (w - img.naturalWidth * scale) / 2,
        (h - img.naturalHeight * scale) / 2,
        img.naturalWidth * scale,
        img.naturalHeight * scale,
      );
    }
  }
  ctx.restore();
}
