"use client";
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import type { PageEntry } from "./pdf-model";
export function PdfCanvas({
  doc,
  entry,
  width,
  height,
  trim,
  thumb = false,
  onError,
}: {
  doc: PDFDocumentProxy;
  entry: PageEntry;
  width: number;
  height?: number;
  trim?: number;
  thumb?: boolean;
  onError?: (s: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(!thumb);
  useEffect(() => {
    if (!host.current || !thumb) return;
    const observer = new IntersectionObserver(
      (entries) => setVisible(entries[0].isIntersecting),
      { rootMargin: "140px" },
    );
    observer.observe(host.current);
    return () => observer.disconnect();
  }, [thumb]);
  useEffect(() => {
    const target = host.current;
    if (!target || !visible || width < 1) return;
    let stopped = false;
    let task: RenderTask | undefined;
    const canvas = document.createElement("canvas");
    async function draw() {
      const page = await doc.getPage(entry.index + 1);
      if (stopped) return;
      const rotation = (page.rotate + entry.rotation + 360) % 360;
      const viewport = page.getViewport({ scale: 1, rotation });
      const [x0, y0, x1, y1] = page.view;
      const ow = x1 - x0,
        oh = y1 - y0;
      const [x, y, w, h] =
        trim !== undefined
          ? [
              x0 + ow * trim,
              y0 + oh * trim,
              ow * (1 - 2 * trim),
              oh * (1 - 2 * trim),
            ]
          : (entry.crop ?? [x0, y0, ow, oh]);
      const rect = [
        ...viewport.convertToViewportPoint(x, y),
        ...viewport.convertToViewportPoint(x + w, y + h),
      ];
      const vw = Math.abs(rect[2] - rect[0]),
        vh = Math.abs(rect[3] - rect[1]);
      const scale = Math.min(width / vw, height ? height / vh : Infinity);
      const cssWidth = vw * scale,
        cssHeight = vh * scale;
      const dpr = Math.min(
        window.devicePixelRatio || 1,
        2,
        Math.sqrt((thumb ? 70000 : 6000000) / (cssWidth * cssHeight)),
        8192 / Math.max(cssHeight, cssWidth),
      );
      const factor = scale * dpr;
      canvas.width = Math.max(1, Math.round(cssWidth * dpr));
      canvas.height = Math.max(1, Math.round(cssHeight * dpr));
      canvas.style.width = cssWidth + "px";
      canvas.style.height = cssHeight + "px";
      const context = canvas.getContext("2d", { alpha: false });
      if (!context)
        throw new Error("Your browser could not allocate the page preview.");
      task = page.render({
        canvas,
        canvasContext: context,
        viewport: page.getViewport({ scale: factor, rotation }),
        transform: [
          1,
          0,
          0,
          1,
          -Math.min(rect[0], rect[2]) * factor,
          -Math.min(rect[1], rect[3]) * factor,
        ],
      });
      await task.promise;
      if (!stopped) target!.replaceChildren(canvas);
    }
    draw().catch((e) => {
      if (!stopped) onError?.(e.message || "Page preview failed.");
    });
    return () => {
      stopped = true;
      task?.cancel();
      if (!target.contains(canvas)) {
        canvas.width = 0;
        canvas.height = 0;
      }
    };
  }, [visible, doc, entry, width, height, trim, thumb, onError]);
  useEffect(() => {
    if (!visible) host.current?.replaceChildren();
  }, [visible]);
  return (
    <div
      className="pdf-canvas"
      ref={host}
      role="img"
      aria-label={"Preview of source page " + (entry.index + 1)}
    />
  );
}
