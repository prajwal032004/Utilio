"use client";

import ImageWave from "./ImageWave";
import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import {
  Check,
  Columns2,
  Crop as CropIcon,
  Maximize,
  Minus,
  Plus,
  RotateCcw,
} from "lucide-react";
import type { Crop, ImageAsset, ImageResult } from "../lib/image-processing";
export type VisibleImage = ImageResult & { url: string; key: string };

export default function ImageViewer({
  asset,
  result,
  crop,
  onCrop,
  working,
  progress,
  startCrop = false,
}: {
  asset: ImageAsset;
  result: VisibleImage | null;
  crop: Crop;
  onCrop: (crop: Crop) => void;
  working: boolean;
  progress: { percent: number; label: string };
  startCrop?: boolean;
}) {
  const [mode, setMode] = useState<"output" | "compare" | "crop">(
    startCrop ? "crop" : "output",
  );
  const [zoom, setZoom] = useState(1),
    [pan, setPan] = useState({ x: 0, y: 0 });
  const [split, setSplit] = useState(50),
    [draft, setDraft] = useState<Crop | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const stage = useRef<HTMLDivElement>(null),
    photo = useRef<HTMLDivElement>(null);
  const gesture = useRef<{
    x: number;
    y: number;
    px: number;
    py: number;
  } | null>(null);
  const contacts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{
    distance: number;
    zoom: number;
    x: number;
    y: number;
    px: number;
    py: number;
  } | null>(null);
  function contactPair() {
    const [a, b] = Array.from(contacts.current.values());
    return {
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
    };
  }
  const workingCrop = draft || crop;
  const isCrop = mode === "crop",
    isCompare = mode === "compare" && result;
  const width = isCrop || !result ? asset.width : result.width;
  const height = isCrop || !result ? asset.height : result.height;
  const scale = Math.min((size.w - 36) / width, (size.h - 38) / height);
  const fit = Math.max(0.001, scale);
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) =>
      setSize({ w: entry.contentRect.width, h: entry.contentRect.height }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const reset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };
  const changeZoom = (factor: number) =>
    setZoom((z) => Math.max(0.25, Math.min(8, z * factor)));
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey && document.activeElement !== el)
        return;
      event.preventDefault();
      changeZoom(
        Math.exp(-Math.max(-100, Math.min(100, event.deltaY)) * 0.003),
      );
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);
  function point(e: PointerEvent) {
    const rect = photo.current!.getBoundingClientRect();
    return {
      x: Math.max(
        0,
        Math.min(100, ((e.clientX - rect.left) / rect.width) * 100),
      ),
      y: Math.max(
        0,
        Math.min(100, ((e.clientY - rect.top) / rect.height) * 100),
      ),
    };
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || !photo.current) return;
    if (isCrop && !photo.current.contains(e.target as Node)) return;
    contacts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    e.currentTarget.setPointerCapture(e.pointerId);
    if (!isCrop && contacts.current.size === 2) {
      pinch.current = { ...contactPair(), zoom, px: pan.x, py: pan.y };
      gesture.current = null;
      return;
    }
    const p = isCrop ? point(e) : { x: e.clientX, y: e.clientY };
    gesture.current = { ...p, px: pan.x, py: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function end(e: PointerEvent) {
    contacts.current.delete(e.pointerId);
    pinch.current = null;
    gesture.current = null;
    const remaining = contacts.current.values().next().value;
    if (!isCrop && remaining)
      gesture.current = { ...remaining, px: pan.x, py: pan.y };
  }
  function move(e: PointerEvent) {
    if (contacts.current.has(e.pointerId))
      contacts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && contacts.current.size >= 2) {
      const now = contactPair(),
        old = pinch.current;
      setZoom(
        Math.max(0.25, Math.min(8, (old.zoom * now.distance) / old.distance)),
      );
      setPan({ x: old.px + now.x - old.x, y: old.py + now.y - old.y });
      return;
    }
    const g = gesture.current;
    if (!g) return;
    if (!isCrop) {
      setPan({ x: g.px + e.clientX - g.x, y: g.py + e.clientY - g.y });
      return;
    }
    const p = point(e);
    if (Math.abs(p.x - g.x) < 0.2 || Math.abs(p.y - g.y) < 0.2) return;
    setDraft({
      x: Math.min(p.x, g.x),
      y: Math.min(p.y, g.y),
      w: Math.abs(p.x - g.x),
      h: Math.abs(p.y - g.y),
    });
  }
  function switchMode(next: typeof mode) {
    setMode(next);
    setDraft(null);
    reset();
  }
  const src = isCrop || !result ? asset.url : result.url;
  return (
    <div className="ie-view">
      <div className="ie-viewbar">
        <div className="ie-buttongroup">
          <button
            type="button"
            aria-pressed={mode === "output"}
            onClick={() => switchMode("output")}
          >
            Output
          </button>
          <button
            type="button"
            aria-pressed={mode === "compare"}
            onClick={() => switchMode("compare")}
          >
            <Columns2 size={15} />
            Compare
          </button>
          <button
            type="button"
            aria-pressed={isCrop}
            onClick={() => switchMode("crop")}
          >
            <CropIcon size={15} />
            Crop
          </button>
        </div>
        <div className="ie-zoom">
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => changeZoom(1 / 1.25)}
          >
            <Minus size={16} />
          </button>
          <output>{Math.round(zoom * 100)}%</output>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => changeZoom(1.25)}
          >
            <Plus size={16} />
          </button>
          <button
            type="button"
            aria-label="Fit image to view"
            title="Fit image to view"
            onClick={reset}
          >
            <Maximize size={15} />
          </button>
        </div>
      </div>
      <div
        className={"ie-stage" + (isCrop ? " ie-cropping" : "")}
        ref={stage}
        role="region"
        aria-label="Image preview. Use plus and minus to zoom, arrow keys to pan, zero to fit."
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "+" || e.key === "=") changeZoom(1.25);
          else if (e.key === "-") changeZoom(0.8);
          else if (e.key === "0") reset();
          else if (
            ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
          ) {
            e.preventDefault();
            setPan((p) => ({
              x:
                p.x +
                (e.key === "ArrowLeft" ? 24 : e.key === "ArrowRight" ? -24 : 0),
              y:
                p.y +
                (e.key === "ArrowUp" ? 24 : e.key === "ArrowDown" ? -24 : 0),
            }));
          }
        }}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <div
          ref={photo}
          className="ie-photo"
          style={{
            width: width * fit,
            height: height * fit,
            transform:
              "translate(-50%,-50%) translate(" +
              pan.x +
              "px," +
              pan.y +
              "px) scale(" +
              zoom +
              ")",
          }}
        >
          <img
            src={src}
            alt={isCrop ? "Original image to crop" : "Processed image preview"}
            draggable={false}
          />
          {working && (
            <ImageWave progress={progress.percent} label={progress.label} />
          )}
          {isCompare && (
            <>
              <div
                className="ie-before"
                style={{ clipPath: "inset(0 " + (100 - split) + "% 0 0)" }}
              >
                <img src={asset.url} alt="Original image" draggable={false} />
              </div>
              <span className="ie-divider" style={{ left: split + "%" }} />
            </>
          )}
          {isCrop && (
            <div
              className="ie-cropbox"
              style={{
                left: workingCrop.x + "%",
                top: workingCrop.y + "%",
                width: workingCrop.w + "%",
                height: workingCrop.h + "%",
              }}
            />
          )}
        </div>
        {isCompare && (
          <div className="ie-comparelabels">
            <span>Original</span>
            <span>Output</span>
          </div>
        )}
        {working && (
          <span role="status" className="sr">
            Rendering preview…
          </span>
        )}
      </div>
      {mode === "compare" && (
        <label className="ie-compare-slider">
          Comparison position
          <input
            type="range"
            min="0"
            max="100"
            value={split}
            onChange={(e) => setSplit(+e.target.value)}
          />
        </label>
      )}
      {isCrop && (
        <div className="ie-cropcontrols">
          <p>Drag across the original or enter a crop in percent.</p>
          <div className="ie-cropnumbers">
            {(
              [
                ["x", "Left"],
                ["y", "Top"],
                ["w", "Width"],
                ["h", "Height"],
              ] as const
            ).map(([key, label]) => (
              <label key={key}>
                {label}
                <input
                  type="number"
                  step=".1"
                  value={+workingCrop[key].toFixed(1)}
                  min={key === "x" || key === "y" ? 0 : 0.1}
                  max="100"
                  onChange={(e) => {
                    const c = { ...workingCrop, [key]: Number(e.target.value) };
                    c.x = Math.min(99.9, Math.max(0, c.x));
                    c.y = Math.min(99.9, Math.max(0, c.y));
                    c.w = Math.min(100 - c.x, Math.max(0.1, c.w));
                    c.h = Math.min(100 - c.y, Math.max(0.1, c.h));
                    setDraft(c);
                  }}
                />
              </label>
            ))}
          </div>
          <div className="ie-actions">
            <button
              type="button"
              onClick={() => setDraft({ x: 0, y: 0, w: 100, h: 100 })}
            >
              <RotateCcw size={14} />
              Reset crop
            </button>
            <button
              className="ie-primary"
              type="button"
              onClick={() => {
                onCrop(workingCrop);
                switchMode("output");
              }}
            >
              <Check size={14} />
              Apply crop
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
