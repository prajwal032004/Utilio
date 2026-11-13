"use client";
import ImageWave from "./ImageWave";
import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import {
  Brush,
  Check,
  Download,
  Eraser,
  ImagePlus,
  Redo2,
  ScanLine,
  Undo2,
} from "lucide-react";
import {
  composite,
  frame,
  maskCanvas,
  modelEdge,
} from "../lib/background-composite";
import type { Background, Stroke } from "../lib/background-composite";
import { downloadImage, loadImage } from "../lib/image-processing";
import { keyMask } from "../lib/background-key.mjs";
import "./background-studio.css";

const remembered = new WeakMap<
  File,
  Partial<Record<"fast" | "detail", Uint8ClampedArray<ArrayBuffer>>>
>();
const initialBackground: Background = {
  kind: "transparent",
  color: "#ffffff",
  second: "#7d66c7",
  blur: 2,
  angle: 35,
  image: null,
};
type View = "result" | "mask" | "original";
export default function BackgroundStudio({
  file,
  onApply,
  files = [],
  tool = "",
}: {
  file: File;
  files?: File[];
  onApply: (file: File) => void;
  tool?: string;
}) {
  const [batchStatus, setBatchStatus] = useState("");
  const batchController = useRef<AbortController | null>(null);
  async function exportBatch() {
    if (batchController.current || files.length < 2) return;
    const task = new AbortController();
    batchController.current = task;
    setBatchStatus("Preparing batch");
    setError("");
    try {
      const { batchCutouts } = await import("../lib/background-batch");
      const blob = await batchCutouts([...files], task.signal, setBatchStatus);
      task.signal.throwIfAborted();
      downloadImage(blob, "utlio-transparent-cutouts.zip");
    } catch (e) {
      if (!task.signal.aborted)
        setError(e instanceof Error ? e.message : "Batch export failed.");
    } finally {
      if (batchController.current === task) {
        batchController.current = null;
        setBatchStatus("");
      }
    }
  }
  const isKey = tool === "chroma-key";
  const [tier, setTier] = useState<"fast" | "detail">("fast");
  const [keyColor, setKeyColor] = useState("#00ff00"),
    [tolerance, setTolerance] = useState(18),
    [softness, setSoftness] = useState(12);
  const [keyInput, setKeyInput] = useState<ImageData | null>(null);
  const [source, setSource] = useState<HTMLImageElement | null>(null),
    [mask, setMask] = useState<HTMLCanvasElement | null>(null);
  const [label, setLabel] = useState("Opening image"),
    [progress, setProgress] = useState<number | null>(null),
    [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0),
    [running, setRunning] = useState(true),
    [exporting, setExporting] = useState(false);
  const [view, setView] = useState<View>("result"),
    [mode, setMode] = useState<"erase" | "restore">("erase"),
    [brush, setBrush] = useState(5);
  const [background, setBackground] = useState<Background>(initialBackground),
    [strokes, setStrokes] = useState<Stroke[]>([]),
    [cursor, setCursor] = useState(0);
  const [zoom, setZoom] = useState(1),
    [point, setPoint] = useState({ x: 0.5, y: 0.5 }),
    [hover, setHover] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null),
    worker = useRef<Worker | null>(null),
    canceled = useRef(false),
    draft = useRef<Stroke | null>(null);
  const stage = useRef<HTMLDivElement>(null),
    backInput = useRef<HTMLInputElement>(null),
    backUrl = useRef(""),
    backGeneration = useRef(0),
    generation = useRef(0);
  const raf = useRef(0),
    draw = useRef<() => void>(() => {});
  const w = source?.naturalWidth || 1,
    h = source?.naturalHeight || 1,
    previewScale = Math.min(1, 1600 / Math.max(w, h));
  useEffect(() => {
    let disposed = false;
    const url = URL.createObjectURL(file);
    generation.current++;
    backGeneration.current++;
    if (backUrl.current) {
      URL.revokeObjectURL(backUrl.current);
      backUrl.current = "";
    }
    canceled.current = false;
    setBatchStatus("");
    setSource(null);
    setMask(null);
    setError("");
    setRunning(true);
    setLabel("Opening image");
    setProgress(null);
    setStrokes([]);
    setCursor(0);
    setZoom(1);
    setView("result");
    setKeyInput(null);
    setExporting(false);
    const kind: Background["kind"] =
      tool === "gradient-background"
        ? "gradient"
        : tool === "blur-background"
          ? "blur"
          : tool === "product-background"
            ? "solid"
            : "transparent";
    setBackground({ ...initialBackground, kind });
    const image = new Image();
    image.src = url;
    function fail(message: string) {
      if (!disposed && !canceled.current) {
        setError(message);
        setRunning(false);
        setLabel("");
        setProgress(null);
      }
    }
    void (async () => {
      await image.decode();
      if (disposed || canceled.current) return;
      if (image.naturalWidth * image.naturalHeight > 48_000_000)
        throw new Error("Choose an image below 48 megapixels.");
      setSource(image);
      if (isKey) {
        const scale = Math.min(
          1,
          1600 / Math.max(image.naturalWidth, image.naturalHeight),
        );
        const kc = frame(
            Math.max(1, Math.round(image.naturalWidth * scale)),
            Math.max(1, Math.round(image.naturalHeight * scale)),
          ),
          cx = kc.getContext("2d", { willReadFrequently: true })!;
        cx.drawImage(image, 0, 0, kc.width, kc.height);
        setKeyInput(cx.getImageData(0, 0, kc.width, kc.height));
        kc.width = kc.height = 1;
        setRunning(false);
        setLabel("");
        return;
      }
      const prior = remembered.get(file)?.[tier];
      if (prior) {
        setMask(maskCanvas(prior));
        setRunning(false);
        setLabel("");
        return;
      }
      if (!window.isSecureContext)
        throw new Error("Open this workspace over HTTPS to use local AI.");
      const scratch = frame(modelEdge, modelEdge),
        ctx = scratch.getContext("2d", { willReadFrequently: true })!;
      ctx.imageSmoothingQuality = "high";
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, modelEdge, modelEdge);
      ctx.drawImage(image, 0, 0, modelEdge, modelEdge);
      const input = ctx.getImageData(0, 0, modelEdge, modelEdge);
      scratch.width = scratch.height = 1;
      const activeWorker = new Worker("/background-engine/segment-worker.mjs", {
        type: "module",
      });
      worker.current = activeWorker;
      setLabel("Starting local engine");
      activeWorker.onmessage = ({ data }) => {
        if (disposed || canceled.current) return;
        if (data.type === "status") {
          setLabel(data.label);
          setProgress(data.progress);
          return;
        }
        if (data.type === "success") {
          const alpha = new Uint8ClampedArray(data.mask);
          remembered.set(file, { ...remembered.get(file), [tier]: alpha });
          setMask(maskCanvas(alpha));
          setRunning(false);
          setLabel("");
        } else fail(data.message || "The background model could not finish.");
        activeWorker.terminate();
        worker.current = null;
      };
      activeWorker.onerror = () => {
        fail(
          "The local engine could not load. Reconnect and retry in a browser with WebAssembly SIMD.",
        );
        activeWorker.terminate();
        worker.current = null;
      };
      activeWorker.postMessage({ rgba: input.data.buffer, tier }, [
        input.data.buffer,
      ]);
    })().catch((e) =>
      fail(e instanceof Error ? e.message : "The image could not be opened."),
    );
    return () => {
      disposed = true;
      batchController.current?.abort();
      batchController.current = null;
      generation.current++;
      backGeneration.current++;
      worker.current?.terminate();
      worker.current = null;
      URL.revokeObjectURL(url);
      if (backUrl.current) {
        URL.revokeObjectURL(backUrl.current);
        backUrl.current = "";
      }
      cancelAnimationFrame(raf.current);
    };
  }, [file, attempt, tool, isKey, tier]);
  useEffect(() => {
    if (!isKey || !keyInput) return;
    const timer = setTimeout(
      () =>
        setMask(
          maskCanvas(
            keyMask(keyInput.data, keyColor, tolerance, softness),
            keyInput.width,
            keyInput.height,
          ),
        ),
      80,
    );
    return () => clearTimeout(timer);
  }, [isKey, keyInput, keyColor, tolerance, softness]);
  function cancel() {
    canceled.current = true;
    worker.current?.terminate();
    worker.current = null;
    setRunning(false);
    setLabel("Detection canceled");
    setProgress(null);
  }
  useEffect(() => {
    draw.current = () => {
      const el = canvas.current;
      if (!el || !source) return;
      if (!mask) {
        const ctx = el.getContext("2d");
        ctx?.drawImage(source, 0, 0, el.width, el.height);
        return;
      }
      const edits = strokes.slice(0, cursor);
      if (draft.current) edits.push(draft.current);
      composite(el, source, mask, edits, background, view);
    };
    draw.current();
  }, [source, mask, view, strokes, cursor, background]);
  function renderSoon() {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => draw.current());
  }
  function coordinates(e: PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  }
  function commit(stroke: Stroke) {
    setStrokes((s) => [...s.slice(0, cursor), stroke]);
    setCursor(cursor + 1);
  }
  function start(e: PointerEvent<HTMLCanvasElement>) {
    if (!mask || view === "original" || e.button !== 0 || e.altKey) return;
    const p = coordinates(e);
    setPoint(p);
    setHover(true);
    e.currentTarget.focus({ preventScroll: true });
    e.currentTarget.setPointerCapture(e.pointerId);
    draft.current = {
      points: [p],
      width: brush / 100,
      restore: mode === "restore",
    };
    renderSoon();
  }
  function move(e: PointerEvent<HTMLCanvasElement>) {
    const p = coordinates(e);
    setPoint(p);
    setHover(true);
    if (draft.current) {
      draft.current.points.push(p);
      renderSoon();
    }
  }
  function finish() {
    if (draft.current) {
      const edit = draft.current;
      draft.current = null;
      commit(edit);
    }
  }
  async function chooseBackground(f: File) {
    const version = ++backGeneration.current;
    let url = "";
    try {
      const asset = await loadImage(f);
      url = asset.url;
      const img = new Image();
      img.src = url;
      await img.decode();
      if (version !== backGeneration.current) {
        URL.revokeObjectURL(url);
        return;
      }
      if (backUrl.current) URL.revokeObjectURL(backUrl.current);
      backUrl.current = url;
      setBackground((b) => ({ ...b, kind: "image", image: img }));
      setError("");
    } catch (e) {
      if (url) URL.revokeObjectURL(url);
      if (version === backGeneration.current) setError((e as Error).message);
    }
  }
  async function save(apply: boolean) {
    if (!source || !mask || exporting) return;
    setExporting(true);
    setError("");
    const version = generation.current;
    let output: HTMLCanvasElement | undefined;
    try {
      await new Promise((r) => setTimeout(r, 0));
      if (version !== generation.current) return;
      output = frame(w, h);
      composite(
        output,
        source,
        mask,
        strokes.slice(0, cursor),
        background,
        "result",
      );
      const blob = await new Promise<Blob>((resolve, reject) =>
        output!.toBlob(
          (b) =>
            b
              ? resolve(b)
              : reject(
                  new Error("PNG export failed. Try a smaller source image."),
                ),
          "image/png",
        ),
      );
      if (version !== generation.current) return;
      const name = file.name.replace(/\.[^.]*$/, "") + "-cutout.png";
      if (apply) onApply(new File([blob], name, { type: "image/png" }));
      else downloadImage(blob, name);
    } catch (e) {
      if (version === generation.current) setError((e as Error).message);
    } finally {
      if (output) output.width = output.height = 1;
      if (version === generation.current) setExporting(false);
    }
  }
  return (
    <section
      className="bg-studio"
      aria-label={isKey ? "Chroma key editor" : "AI background removal"}
    >
      <div className="bg-heading">
        <div>
          <ScanLine size={19} />
          <h3>{isKey ? "Chroma key" : "Background removal"}</h3>
        </div>
        {isKey ? (
          <span>Local color key</span>
        ) : (
          <label className="bg-tier">
            Local AI model
            <select
              aria-label="Subject detection model"
              value={tier}
              onChange={(e) => setTier(e.target.value as "fast" | "detail")}
            >
              <option value="fast">Fast · U²-NetP · 4.6 MB</option>
              <option value="detail">Detailed · 168 MiB download</option>
            </select>
          </label>
        )}
      </div>
      {running&&source&&<ImageWave src={source.src} progress={progress??0} label={label}/>}
      {running && (
        <div className="bg-status" role="status">
          {label}
          {progress !== null ? " · " + progress + "%" : "…"}
          <button type="button" onClick={cancel}>
            Cancel
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="bg-error">
          {error}
        </p>
      )}
      {!running && !mask && (
        <div className="bg-status">
          <span>{error ? "Detection unavailable" : label}</span>
          <button type="button" onClick={() => setAttempt((n) => n + 1)}>
            Retry detection
          </button>
        </div>
      )}
      {source && (
        <>
          <div className="bg-toolbar">
            <div>
              {(["original", "mask", "result"] as const).map((v) => (
                <button
                  type="button"
                  key={v}
                  aria-pressed={view === v}
                  disabled={!mask && v !== "original"}
                  onClick={() => setView(v)}
                >
                  {v === "original"
                    ? "Original"
                    : v === "mask"
                      ? "Mask"
                      : "Cutout"}
                </button>
              ))}
            </div>
            <label>
              Zoom
              <select
                aria-label="Cutout preview zoom"
                value={zoom}
                onChange={(e) => setZoom(+e.target.value)}
              >
                {[1, 1.5, 2, 3].map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? "Fit" : Math.round(n * 100) + "%"}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="bg-stage" ref={stage}>
            <div className="bg-zoom" style={{ width: zoom * 100 + "%" }}>
              <div
                className="bg-picture"
                style={{
                  aspectRatio: w + "/" + h,
                  maxWidth:
                    "min(100%, " +
                    Math.max(1, Math.round((w / h) * 440 * zoom)) +
                    "px)",
                }}
              >
                <canvas
                  ref={canvas}
                  width={Math.max(1, Math.round(w * previewScale))}
                  height={Math.max(1, Math.round(h * previewScale))}
                  aria-label="Mask painting canvas. Arrow keys move the brush. Space applies one brush mark."
                  tabIndex={0}
                  onPointerDown={start}
                  onPointerMove={move}
                  onPointerUp={finish}
                  onPointerCancel={finish}
                  onPointerLeave={() => setHover(false)}
                  onFocus={() => setHover(true)}
                  onBlur={() => setHover(false)}
                  onKeyDown={(e) => {
                    if (!mask || view === "original") return;
                    if (e.key === " ") {
                      e.preventDefault();
                      commit({
                        points: [point],
                        restore: mode === "restore",
                        width: brush / 100,
                      });
                    }
                    if (
                      [
                        "ArrowLeft",
                        "ArrowRight",
                        "ArrowUp",
                        "ArrowDown",
                      ].includes(e.key)
                    ) {
                      e.preventDefault();
                      const step = e.shiftKey ? 0.05 : 0.01;
                      setPoint((p) => ({
                        x: Math.max(
                          0,
                          Math.min(
                            1,
                            p.x +
                              (e.key === "ArrowLeft"
                                ? -step
                                : e.key === "ArrowRight"
                                  ? step
                                  : 0),
                          ),
                        ),
                        y: Math.max(
                          0,
                          Math.min(
                            1,
                            p.y +
                              (e.key === "ArrowUp"
                                ? -step
                                : e.key === "ArrowDown"
                                  ? step
                                  : 0),
                          ),
                        ),
                      }));
                    }
                  }}
                />
                {hover && mask && view !== "original" && (
                  <i
                    className="bg-brushcursor"
                    style={{
                      left: point.x * 100 + "%",
                      top: point.y * 100 + "%",
                      width: (brush * Math.min(w, h)) / w + "%",
                      height: (brush * Math.min(w, h)) / h + "%",
                    }}
                  />
                )}
              </div>
            </div>
          </div>
        </>
      )}
      {isKey && source && (
        <fieldset className="bg-key">
          <legend>Key color</legend>
          <div className="bg-row">
            <input
              aria-label="Key color"
              type="color"
              value={keyColor}
              onChange={(e) => setKeyColor(e.target.value)}
            />
            <label>
              Tolerance{" "}
              <input
                aria-label="Key tolerance"
                type="range"
                min="0"
                max="100"
                value={tolerance}
                onChange={(e) => setTolerance(+e.target.value)}
              />
            </label>
            <label>
              Softness{" "}
              <input
                aria-label="Key softness"
                type="range"
                min="0"
                max="50"
                value={softness}
                onChange={(e) => setSoftness(+e.target.value)}
              />
            </label>
          </div>
        </fieldset>
      )}
      {mask && (
        <>
          <div className="bg-settings">
            <fieldset>
              <legend>Refine mask</legend>
              <div className="bg-row">
                <button
                  type="button"
                  aria-pressed={mode === "erase"}
                  onClick={() => {
                    setMode("erase");
                    if (view === "original") setView("result");
                  }}
                >
                  <Eraser size={14} />
                  Erase
                </button>
                <button
                  type="button"
                  aria-pressed={mode === "restore"}
                  onClick={() => {
                    setMode("restore");
                    if (view === "original") setView("result");
                  }}
                >
                  <Brush size={14} />
                  Restore
                </button>
                <button
                  type="button"
                  title="Undo mask edit"
                  aria-label="Undo mask edit"
                  disabled={!cursor}
                  onClick={() => setCursor((n) => n - 1)}
                >
                  <Undo2 size={15} />
                </button>
                <button
                  type="button"
                  aria-label="Redo mask edit"
                  title="Redo mask edit"
                  disabled={cursor >= strokes.length}
                  onClick={() => setCursor((n) => n + 1)}
                >
                  <Redo2 size={15} />
                </button>
              </div>
              <label>
                Brush size <output>{brush}%</output>
                <input
                  aria-label="Brush size"
                  type="range"
                  min=".5"
                  max="30"
                  step=".5"
                  value={brush}
                  onChange={(e) => setBrush(+e.target.value)}
                />
              </label>
            </fieldset>
            <fieldset>
              <legend>Background</legend>
              <div className="bg-row">
                <button
                  type="button"
                  aria-pressed={background.kind === "transparent"}
                  onClick={() =>
                    setBackground((b) => ({ ...b, kind: "transparent" }))
                  }
                >
                  Transparent
                </button>
                <button
                  type="button"
                  aria-pressed={background.kind === "solid"}
                  onClick={() =>
                    setBackground((b) => ({ ...b, kind: "solid" }))
                  }
                >
                  Color
                </button>
                <button
                  type="button"
                  aria-pressed={background.kind === "gradient"}
                  onClick={() =>
                    setBackground((b) => ({ ...b, kind: "gradient" }))
                  }
                >
                  Gradient
                </button>
                <button
                  type="button"
                  aria-pressed={background.kind === "blur"}
                  onClick={() => setBackground((b) => ({ ...b, kind: "blur" }))}
                >
                  Blur
                </button>
                <label className="bg-color">
                  <input
                    aria-label="Background color"
                    type="color"
                    value={background.color}
                    onChange={(e) =>
                      setBackground((b) => ({
                        ...b,
                        kind: b.kind === "gradient" ? "gradient" : "solid",
                        color: e.target.value,
                      }))
                    }
                  />
                </label>
                <button
                  type="button"
                  aria-label="Choose background image"
                  title="Choose background image"
                  aria-pressed={background.kind === "image"}
                  onClick={() => backInput.current?.click()}
                >
                  <ImagePlus size={16} />
                </button>
                <input
                  ref={backInput}
                  hidden
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Background image file"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) void chooseBackground(f);
                  }}
                />
              </div>
              {background.kind === "gradient" && (
                <>
                  <label>
                    Second color
                    <input
                      aria-label="Gradient second color"
                      type="color"
                      value={background.second}
                      onChange={(e) =>
                        setBackground((b) => ({ ...b, second: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Angle
                    <input
                      aria-label="Gradient angle"
                      type="range"
                      min="0"
                      max="360"
                      value={background.angle}
                      onChange={(e) =>
                        setBackground((b) => ({ ...b, angle: +e.target.value }))
                      }
                    />
                  </label>
                </>
              )}
              {background.kind === "blur" && (
                <label>
                  Blur strength
                  <input
                    aria-label="Background blur strength"
                    type="range"
                    min=".25"
                    max="8"
                    step=".25"
                    value={background.blur}
                    onChange={(e) =>
                      setBackground((b) => ({ ...b, blur: +e.target.value }))
                    }
                  />
                </label>
              )}
            </fieldset>
          </div>
          <div className="bg-actions">
            <small>
              {w.toLocaleString()} × {h.toLocaleString()} px · PNG
            </small>
            <button
              type="button"
              disabled={exporting}
              onClick={() => void save(false)}
            >
              <Download size={15} />
              Download cutout
            </button>
            <button
              className="bg-primary"
              type="button"
              disabled={exporting}
              onClick={() => void save(true)}
            >
              <Check size={15} />
              {exporting ? "Preparing…" : "Use in editor"}
            </button>
          </div>
        </>
      )}
      {!isKey && (files.length > 1 || batchStatus) && (
        <div className="bg-batch">
          {batchStatus ? (
            <>
              <span role="status">{batchStatus}</span>
              <button
                type="button"
                onClick={() => batchController.current?.abort()}
              >
                Cancel batch
              </button>
            </>
          ) : (
            <>
              <span>Transparent PNGs · Fast model · ZIP</span>
              <button
                type="button"
                disabled={running || exporting}
                onClick={() => void exportBatch()}
              >
                <Download size={15} />
                Remove backgrounds ({files.length})
              </button>
            </>
          )}
        </div>
      )}
      <details className="bg-info">
        <summary>Processing and privacy</summary>
        {isKey ? (
          <p>
            Choose the backdrop color and tune tolerance and softness. The color
            key is evaluated locally at up to 1,600 pixels on its longest edge
            before full-resolution compositing.
          </p>
        ) : (
          <p>
            Both models estimate the subject at 320 × 320 pixels. Detailed uses
            a larger network and can improve complex shapes. Changing model
            starts a fresh mask. Refine fine hair and translucent edges with the
            mask brushes. Export keeps the original image dimensions. Fast uses
            the bundled U²-NetP model. Selecting Detailed downloads the
            hash-verified full U²-Net weights from Hugging Face and caches them
            locally. Image pixels stay on this device.{" "}
            <a href="/background-engine/NOTICE.txt">
              Model and runtime notices
            </a>
          </p>
        )}
      </details>
    </section>
  );
}
