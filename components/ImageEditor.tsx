"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDownToLine,
  Check,
  Download,
  ImagePlus,
  Layers,
  ListChecks,
  Plus,
  RotateCw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import dynamic from "next/dynamic";
import { imageToolMap, type StudioMode } from "../lib/image-tools";
import ImageToolIcon from "./ImageToolIcon";
import ImageAnalysis from "./ImageAnalysis";
import { presets, type OutputFrame } from "../lib/image-presets";
import ImageEntryPoints from "./ImageEntryPoints";
import PhotoControls from "./PhotoControls";
import "./creative.css";
const loading = () => (
  <p role="status" className="studio-file-note">
    Opening editor…
  </p>
);
const PortraitAiStudio = dynamic(() => import("./PortraitAiStudio"), {
  ssr: false,
  loading,
});
const BackgroundStudio = dynamic(() => import("./BackgroundStudio"), {
  ssr: false,
  loading,
});
const AiImageLab = dynamic(() => import("./AiImageLab"), {
  ssr: false,
  loading,
});
const LayerStudio = dynamic(() => import("./LayerStudio"), {
  ssr: false,
  loading,
});
const RetouchStudio = dynamic(() => import("./RetouchStudio"), {
  ssr: false,
  loading,
});
import ImageViewer from "./ImageViewer";
import type { VisibleImage } from "./ImageViewer";
import {
  defaults,
  downloadImage,
  imageBytes,
  loadImage,
  outputName,
  processImage,
} from "../lib/image-processing";
import type { ImageAsset, ImageOptions } from "../lib/image-processing";
import "./image-editor.css";

function initialOptions(tool: string): ImageOptions {
  const mime = /webp/.test(tool)
    ? "image/webp"
    : /jpeg|jpg/.test(tool)
      ? "image/jpeg"
      : /png/.test(tool)
        ? "image/png"
        : "original";
  return {
    ...defaults,
    ...(presets.find((p) => p.slug + "-resizer" === tool)
      ? {
          frame: {
            ...presets.find((p) => p.slug + "-resizer" === tool)!,
            fit: "cover" as const,
            color: "#ffffff",
          },
        }
      : {}),
    format: mime,
    quality: tool.includes("compress") ? 75 : 85,
  };
}
const formatLabel = (mime: string) => mime.split("/").pop()?.toUpperCase();
const accept =
  "image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif,.jpg,.jpeg,.png,.webp,.bmp,.gif,.avif";

export default function ImageEditor({ tool = "" }: { tool?: string }) {
  const [mode, setMode] = useState<StudioMode>(
    imageToolMap.get(tool)?.mode || "edit",
  );
  const [intent, setIntent] = useState(tool),
    [inputFile, setInputFile] = useState<File | null>(null);
  const [versions, setVersions] = useState<
      { id: string; before: ImageOptions; after: ImageOptions }[]
    >([]),
    [redos, setRedos] = useState<typeof versions>([]);
  const [items, setItems] = useState<ImageAsset[]>([]),
    [activeId, setActive] = useState(""),
    [selection, setSelection] = useState<string[]>([]);
  const [settings, setSettings] = useState<Record<string, ImageOptions>>({}),
    [shown, setShown] = useState<VisibleImage | null>(null);
  const [errors, setErrors] = useState<string[]>([]),
    [busy, setBusy] = useState(""),
    [drag, setDrag] = useState(false),
    [previewing, setPreviewing] = useState(false);
  const [target, setTarget] = useState<"" | "custom">("");
  const fileInput = useRef<HTMLInputElement>(null),
    sourceUrls = useRef(new Set<string>()),
    alive = useRef(true),
    lock = useRef(false);
  const job = useRef<AbortController | null>(null),
    dragDepth = useRef(0),
    reorderId = useRef(""),
    railAnchor = useRef("");
  const asset = items.find((i) => i.id === activeId),
    options = settings[activeId] || defaults,
    key = activeId + JSON.stringify(options);
  const [renderProgress, setRenderProgress] = useState({
    percent: 0,
    label: "Preparing image",
  });
  const [avif, setAvif] = useState(false);
  useEffect(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 1;
    c.toBlob((b) => setAvif(b?.type === "image/avif"), "image/avif");
  }, []);
  const [copied, setCopied] = useState("");
  const result = shown?.key === key ? shown : null;
  const selected = items.filter((i) => selection.includes(i.id));
  useEffect(() => {
    alive.current = true;
    const owned = sourceUrls.current;
    return () => {
      alive.current = false;
      job.current?.abort();
      owned.forEach((url) => URL.revokeObjectURL(url));
      owned.clear();
    };
  }, []);
  useEffect(() => {
    if (!asset || mode !== "edit") {
      setShown(null);
      setPreviewing(false);
      return;
    }
    const abort = new AbortController();
    let url = "";
    setRenderProgress({ percent: 0, label: "Preparing image" });
    setPreviewing(true);
    setShown(null);
    const timer = setTimeout(async () => {
      try {
        const data = await processImage(
          asset.file,
          options,
          abort.signal,
          (percent, label) => {
            if (!abort.signal.aborted) setRenderProgress({ percent, label });
          },
        );
        if (abort.signal.aborted) return;
        url = URL.createObjectURL(data.blob);
        setShown({ ...data, key, url });
      } catch (err) {
        if (!abort.signal.aborted) setErrors([(err as Error).message]);
      } finally {
        if (!abort.signal.aborted) setPreviewing(false);
      }
    }, 160);
    return () => {
      clearTimeout(timer);
      abort.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [asset, key, options, mode]);
  async function add(files: File[], activate = false) {
    if (lock.current || !files.length) return;
    lock.current = true;
    setErrors([]);
    const added: ImageAsset[] = [],
      messages: string[] = [];
    const capacity = Math.max(0, 100 - items.length);
    if (files.length > capacity)
      messages.push("Each batch holds up to 100 images.");
    try {
      for (const [index, file] of files.slice(0, capacity).entries()) {
        setBusy(
          "Opening " + (index + 1) + " of " + Math.min(files.length, capacity),
        );
        try {
          const entry = await loadImage(file);
          if (!alive.current) {
            URL.revokeObjectURL(entry.url);
            break;
          }
          added.push(entry);
          sourceUrls.current.add(entry.url);
        } catch (err) {
          messages.push(
            file.name +
              " — " +
              ((err as Error).message || "Could not decode this image."),
          );
        }
      }
      if (!alive.current) return;
      const intent = activate ? "image-studio" : tool || location.pathname;
      const init = initialOptions(intent);
      setSettings((old) => ({
        ...old,
        ...Object.fromEntries(
          added.map((i) => [
            i.id,
            {
              ...init,
              format:
                intent.includes("compress") && i.type === "image/png"
                  ? "image/webp"
                  : init.format === "original" &&
                      !["image/png", "image/jpeg", "image/webp"].includes(
                        i.type,
                      )
                    ? "image/png"
                    : init.format,
            },
          ]),
        ),
      }));
      setItems((old) => [...old, ...added]);
      setSelection((old) => [...old, ...added.map((i) => i.id)]);
      if ((!asset || activate) && added.length) {
        setActive(added[0].id);
        railAnchor.current = added[0].id;
      }
      setErrors(messages);
      return added.length > 0;
    } finally {
      lock.current = false;
      if (alive.current) setBusy("");
    }
  }
  const update = useCallback(
    (change: Partial<ImageOptions>) => {
      const after = { ...options, ...change };
      setVersions((s) => [
        ...s.slice(-59),
        { id: activeId, before: options, after },
      ]);
      setRedos([]);
      setSettings((s) => ({ ...s, [activeId]: after }));
    },
    [activeId, options],
  );
  function stepHistory(redo: boolean) {
    const stack = redo ? redos : versions;
    const ix = stack.findLastIndex((v) => v.id === activeId);
    if (ix === -1) return;
    const rec = stack[ix];
    (redo ? setRedos : setVersions)((s) => s.filter((_, i) => i !== ix));
    (redo ? setVersions : setRedos)((s) => [...s, rec]);
    setSettings((s) => ({ ...s, [activeId]: redo ? rec.after : rec.before }));
  }
  async function changeMode(next: StudioMode, slug: string) {
    if (!asset || (mode === "edit" && !result && next !== "edit")) return;
    if (mode === "edit" && next !== "edit") {
      const modified =
        options.frame ||
        options.turn ||
        options.maxEdge ||
        options.watermark ||
        options.grade ||
        JSON.stringify(options.crop) !== JSON.stringify(defaults.crop);
      if (modified) {
        setBusy("Preparing studio input");
        try {
          const { blob } = await processImage(asset.file, {
            ...options,
            format: "image/png",
          });
          if (!alive.current) return;
          setInputFile(
            new File(
              [blob],
              asset.file.name.replace(/\\.[^.]+$/, "") + ".png",
              { type: "image/png" },
            ),
          );
        } catch (e) {
          setErrors([(e as Error).message]);
          return;
        } finally {
          if (alive.current) setBusy("");
        }
      } else setInputFile(asset.file);
    }
    setIntent(slug);
    setMode(next);
  }
  async function applyCreative(file: File) {
    if (items.length >= 100) {
      setErrors(["This batch is full. Remove an image to add an edited copy."]);
      return;
    }
    const added = await add([file], true);
    if (added && alive.current) {
      setMode("edit");
      setInputFile(null);
      setIntent("image-studio");
    }
  }
  async function blank() {
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1080;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, c.width, c.height);
    c.toBlob((b) => {
      if (b) {
        setMode("design");
        void add([new File([b], "canvas.png", { type: "image/png" })], true);
      }
    }, "image/png");
  }
  function remove() {
    setInputFile(null);
    setCopied("");
    const ids = selection.length ? selection : [activeId];
    items
      .filter((i) => ids.includes(i.id))
      .forEach((i) => {
        URL.revokeObjectURL(i.url);
        sourceUrls.current.delete(i.url);
      });
    const rest = items.filter((i) => !ids.includes(i.id));
    setItems(rest);
    setSelection([]);
    setSettings((s) =>
      Object.fromEntries(Object.entries(s).filter(([id]) => !ids.includes(id))),
    );
    if (ids.includes(activeId)) setActive(rest[0]?.id || "");
  }
  function pick(id: string, range = false, toggle = false) {
    if (range && railAnchor.current) {
      const a = items.findIndex((i) => i.id === railAnchor.current),
        b = items.findIndex((i) => i.id === id);
      setSelection(
        items
          .slice(Math.max(0, Math.min(a, b)), Math.max(a, b) + 1)
          .map((i) => i.id),
      );
    } else if (toggle) {
      setSelection((old) =>
        old.includes(id) ? old.filter((v) => v !== id) : [...old, id],
      );
      railAnchor.current = id;
    } else railAnchor.current = id;
    setActive(id);
    setInputFile(null);
    setCopied("");
    setTarget("");
  }
  function reorder(from: string, to: string) {
    if (!from || from === to) return;
    setItems((list) => {
      const next = [...list],
        a = next.findIndex((i) => i.id === from),
        b = next.findIndex((i) => i.id === to);
      if (a < 0 || b < 0) return list;
      next.splice(b, 0, next.splice(a, 1)[0]);
      return next;
    });
  }
  async function batch() {
    if (lock.current || !selected.length) return;
    lock.current = true;
    setErrors([]);
    const abort = new AbortController();
    job.current = abort;
    try {
      if (selected.length === 1) {
        const i = selected[0],
          data =
            i.id === activeId && result
              ? result
              : await (setBusy("Preparing image"),
                processImage(i.file, settings[i.id], abort.signal));
        downloadImage(data.blob, outputName(i.file.name, data.blob.type));
        return;
      }
      const { Zip, ZipPassThrough } = await import("fflate");
      const chunks: ArrayBuffer[] = [];
      let zipError: Error | undefined,
        totalBytes = 0;
      const zip = new Zip((error, chunk) => {
        if (error) {
          zipError = error;
          return;
        }
        chunks.push(new Uint8Array(chunk).buffer);
      });
      for (const [idx, i] of selected.entries()) {
        abort.signal.throwIfAborted();
        setBusy("Exporting " + (idx + 1) + " of " + selected.length);
        const data =
          i.id === activeId && result
            ? result
            : await processImage(i.file, settings[i.id], abort.signal);
        totalBytes += data.blob.size;
        if (totalBytes > 256 * 1024 * 1024)
          throw new Error(
            "This ZIP would exceed 256 MB. Select fewer images and export again.",
          );
        const part = new ZipPassThrough(
          String(idx + 1).padStart(3, "0") +
            "-" +
            outputName(i.file.name, data.blob.type),
        );
        zip.add(part);
        part.push(new Uint8Array(await data.blob.arrayBuffer()), true);
        if (zipError) throw zipError;
      }
      zip.end();
      if (zipError) throw zipError;
      abort.signal.throwIfAborted();
      downloadImage(
        new Blob(chunks, { type: "application/zip" }),
        "utlio-images.zip",
      );
    } catch (err) {
      if (!abort.signal.aborted) setErrors([(err as Error).message]);
    } finally {
      job.current = null;
      lock.current = false;
      if (alive.current) setBusy("");
    }
  }
  return (
    <section
      className="ie"
      aria-label="Image workspace"
      onDragEnter={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          dragDepth.current++;
          setDrag(true);
        }
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDragLeave={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          dragDepth.current--;
          if (dragDepth.current <= 0) setDrag(false);
        }
      }}
      onDrop={(e) => {
        if (e.dataTransfer.files.length) {
          e.preventDefault();
          dragDepth.current = 0;
          setDrag(false);
          void add(Array.from(e.dataTransfer.files));
        }
      }}
    >
      <input
        ref={fileInput}
        type="file"
        aria-label="Choose images"
        accept={accept}
        multiple
        hidden
        onChange={(e) => {
          void add(Array.from(e.target.files || []));
          e.target.value = "";
        }}
      />
      <header className="ie-head">
        <div className="ie-brand">
          <span className="ie-headicon">
            <Layers size={20} />
          </span>
          <strong>Image workspace</strong>
        </div>
        <span className="ie-local">
          <ShieldCheck size={15} />
          On-device
        </span>
      </header>
      {errors.length > 0 && (
        <div className="ie-errors" role="alert">
          <AlertCircle size={17} />
          <div>
            {errors.slice(0, 4).map((e, i) => (
              <p key={i}>{e}</p>
            ))}
            {errors.length > 4 && (
              <p>{errors.length - 4} additional files could not be opened.</p>
            )}
          </div>
          <button
            type="button"
            title="Dismiss message"
            onClick={() => setErrors([])}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {busy && (
        <div className="ie-busy" role="status">
          <span className="ie-spin" />
          {busy}…
          {job.current && (
            <button type="button" onClick={() => job.current?.abort()}>
              Cancel export
            </button>
          )}
        </div>
      )}
      {!asset ? (
        <div className={"ie-empty" + (drag ? " ie-drag" : "")}>
          <div className="ie-art" aria-hidden="true">
            <div className="ie-art-back" />
            <div className="ie-art-front">
              <svg viewBox="0 0 100 76" fill="none">
                <circle cx="67" cy="23" r="7" fill="#FFDA88" />
                <path d="m2 58 24-25 26 23 16-13 30 22v7H2Z" fill="#5EC8C1" />
                <path d="m2 69 33-26 38 28H2Z" fill="#286D82" />
              </svg>
            </div>
            <span>
              <Plus size={14} />
            </span>
          </div>
          <h2>Drop your images here</h2>
          <p>
            {imageToolMap.get(intent)?.description ||
              "Crop, resize and compare your edits before exporting."}
          </p>
          <button
            type="button"
            className="ie-primary"
            disabled={!!busy}
            onClick={() => fileInput.current?.click()}
          >
            <ImagePlus size={17} />
            Choose images
          </button>
          {["design", "edit"].includes(mode) && (
            <button className="creative-start" onClick={blank}>
              Start with a blank canvas
            </button>
          )}
          <small>
            JPEG, PNG, WebP, BMP, GIF and AVIF · Up to 64 MB each. Animated
            images export as a still.
          </small>
          <ImageEntryPoints />
        </div>
      ) : (
        <>
          <div className="ie-filebar">
            <div>
              <strong>{asset.file.name}</strong>
              <small>
                {asset.width} × {asset.height} · {imageBytes(asset.file.size)} ·{" "}
                {formatLabel(asset.type)}
              </small>
            </div>
            <button
              type="button"
              disabled={!!busy}
              onClick={() => fileInput.current?.click()}
            >
              <Plus size={15} />
              Add images
            </button>
          </div>
          <nav className="creative-nav" aria-label="Image studio workspaces">
            {(
              [
                ["edit", "image-studio", "Photo editor"],
                ["background", "remove-background", "Background"],
                ["ai", "ai-upscale-image", "AI tools"],
                ["portrait", "ai-portrait-retouch", "AI portrait"],
                ["retouch", "retouch-image", "Retouch"],
                ["design", "image-designer", "Layers & design"],
              ] as const
            ).map(([m, slug, title]) => (
              <button
                key={m}
                aria-pressed={mode === m}
                disabled={
                  !!busy || (mode === "edit" && !result && m !== "edit")
                }
                onClick={() => void changeMode(m, slug)}
              >
                <ImageToolIcon slug={slug} size={17} />
                {title}
              </button>
            ))}
          </nav>
          {mode !== "edit" && (
            <div className="studio-mode-wrap" key={activeId + mode}>
              {mode === "portrait" ? (
                <PortraitAiStudio
                  tool={intent}
                  file={inputFile || asset.file}
                  onApply={applyCreative}
                />
              ) : mode === "background" ? (
                <BackgroundStudio
                  files={selected.map((i) =>
                    i.id === activeId && inputFile ? inputFile : i.file,
                  )}
                  tool={intent}
                  file={inputFile || asset.file}
                  onApply={applyCreative}
                />
              ) : mode === "ai" ? (
                <AiImageLab
                  tool={intent}
                  file={inputFile || asset.file}
                  onApply={applyCreative}
                />
              ) : mode === "design" ? (
                <LayerStudio
                  tool={intent}
                  file={inputFile || asset.file}
                  onApply={applyCreative}
                />
              ) : (
                <RetouchStudio
                  file={inputFile || asset.file}
                  onApply={applyCreative}
                />
              )}
            </div>
          )}
          {mode === "edit" && (
            <div className="ie-main">
              <div className="ie-left">
                <ImageViewer
                  startCrop={tool.includes("crop")}
                  key={activeId}
                  asset={asset}
                  result={result}
                  crop={options.crop}
                  onCrop={(crop) => update({ crop })}
                  progress={renderProgress}
                  working={previewing}
                />
                <div className="ie-railhead">
                  <strong>
                    Batch <span>{items.length}</span>
                  </strong>
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() =>
                      setSelection(
                        selected.length === items.length
                          ? []
                          : items.map((i) => i.id),
                      )
                    }
                  >
                    <ListChecks size={15} />
                    {selected.length === items.length
                      ? "Deselect all"
                      : "Select all"}
                  </button>
                  <button
                    type="button"
                    aria-label="Remove selected images"
                    disabled={!!busy || !selected.length}
                    onClick={remove}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <div className="ie-rail">
                  {items.map((i, idx) => (
                    <div
                      className={
                        "ie-thumb" + (i.id === activeId ? " ie-active" : "")
                      }
                      key={i.id}
                      draggable={!busy}
                      onDragStart={(e) => {
                        reorderId.current = i.id;
                        e.dataTransfer.setData("text/plain", i.id);
                      }}
                      onDragEnd={() => {
                        reorderId.current = "";
                      }}
                      onDragOver={(e) => {
                        if (reorderId.current) e.preventDefault();
                      }}
                      onDrop={(e) => {
                        if (reorderId.current) {
                          e.preventDefault();
                          reorder(reorderId.current, i.id);
                          reorderId.current = "";
                        }
                      }}
                    >
                      <button
                        type="button"
                        aria-label={"Preview " + i.file.name}
                        aria-pressed={i.id === activeId}
                        onKeyDown={(e) => {
                          if (
                            e.altKey &&
                            ["ArrowLeft", "ArrowRight"].includes(e.key)
                          ) {
                            e.preventDefault();
                            const dest =
                              items[idx + (e.key === "ArrowLeft" ? -1 : 1)];
                            if (dest) reorder(i.id, dest.id);
                          }
                        }}
                        onClick={(e) =>
                          pick(i.id, e.shiftKey, e.ctrlKey || e.metaKey)
                        }
                        title={i.file.name + " · Alt+arrow to reorder"}
                      >
                        <img src={i.thumbnail} alt="" draggable={false} />
                        <span>{i.file.name}</span>
                      </button>
                      <input
                        type="checkbox"
                        aria-label={
                          "Select " + i.file.name + " for batch export"
                        }
                        checked={selection.includes(i.id)}
                        onChange={() =>
                          setSelection((old) =>
                            old.includes(i.id)
                              ? old.filter((v) => v !== i.id)
                              : [...old, i.id],
                          )
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
              <aside className="ie-panel">
                <h3>
                  <SlidersHorizontal size={16} />
                  Export settings
                </h3>
                <div className="creative-tools">
                  <button
                    disabled={!versions.some((v) => v.id === activeId)}
                    onClick={() => stepHistory(false)}
                  >
                    Undo edit
                  </button>
                  <button
                    disabled={!redos.some((v) => v.id === activeId)}
                    onClick={() => stepHistory(true)}
                  >
                    Redo edit
                  </button>
                </div>
                <PhotoControls
                  grade={options.grade}
                  start={tool}
                  change={(grade) => update({ grade })}
                />
                <label>
                  Format
                  <select
                    aria-label="Format"
                    value={options.format}
                    onChange={(e) => update({ format: e.target.value })}
                  >
                    {["image/jpeg", "image/webp", "image/png"].includes(
                      asset.type,
                    ) && <option value="original">Original format</option>}
                    <option value="image/jpeg">JPEG</option>
                    <option value="image/webp">WebP</option>
                    <option value="image/png">PNG</option>
                    {avif && <option value="image/avif">AVIF</option>}
                  </select>
                </label>
                {(options.format === "original"
                  ? asset.type
                  : options.format) !== "image/png" && (
                  <label className="ie-quality">
                    <span>
                      Quality <output>{options.quality}%</output>
                    </span>
                    <input
                      type="range"
                      min="1"
                      max="100"
                      value={options.quality}
                      onChange={(e) => update({ quality: +e.target.value })}
                    />
                  </label>
                )}
                <label>
                  Canvas preset
                  <select
                    aria-label="Canvas preset"
                    value={
                      options.frame
                        ? presets.find(
                            (p) =>
                              p.width === options.frame!.width &&
                              p.height === options.frame!.height,
                          )?.slug || "custom"
                        : ""
                    }
                    onChange={(e) => {
                      const preset = presets.find(
                        (p) => p.slug === e.target.value,
                      );
                      update({
                        frame: preset
                          ? {
                              width: preset.width,
                              height: preset.height,
                              fit: "cover",
                              color: "#ffffff",
                            }
                          : e.target.value === "custom"
                            ? {
                                width: asset.width,
                                height: asset.height,
                                fit: "contain",
                                color: "#ffffff",
                              }
                            : undefined,
                      });
                    }}
                  >
                    <option value="">Source aspect ratio</option>
                    {presets.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.name} · {p.width} × {p.height}
                      </option>
                    ))}
                    <option value="custom">Custom canvas</option>
                  </select>
                </label>
                {options.frame && (
                  <>
                    <label>
                      Canvas width
                      <input
                        type="number"
                        min="1"
                        max="12000"
                        value={options.frame.width}
                        onChange={(e) =>
                          update({
                            frame: {
                              ...options.frame!,
                              width: Math.min(
                                12000,
                                Math.max(1, Math.round(+e.target.value)),
                              ),
                            },
                          })
                        }
                      />
                    </label>
                    <label>
                      Canvas height
                      <input
                        type="number"
                        min="1"
                        max="12000"
                        value={options.frame.height}
                        onChange={(e) =>
                          update({
                            frame: {
                              ...options.frame!,
                              height: Math.min(
                                12000,
                                Math.max(1, Math.round(+e.target.value)),
                              ),
                            },
                          })
                        }
                      />
                    </label>
                    <label>
                      Image fit
                      <select
                        value={options.frame.fit}
                        onChange={(e) =>
                          update({
                            frame: {
                              ...options.frame!,
                              fit: e.target.value as OutputFrame["fit"],
                            },
                          })
                        }
                      >
                        <option value="contain">Fit with padding</option>
                        <option value="cover">Fill and crop</option>
                      </select>
                    </label>
                    {options.frame.fit === "contain" && (
                      <label>
                        Padding colour
                        <input
                          type="color"
                          value={options.frame.color}
                          onChange={(e) =>
                            update({
                              frame: {
                                ...options.frame!,
                                color: e.target.value,
                              },
                            })
                          }
                        />
                      </label>
                    )}
                  </>
                )}
                <label>
                  Longest edge
                  <select
                    aria-label="Longest edge"
                    value={
                      target === "custom" ||
                      (options.maxEdge &&
                        ![1024, 1920, 2560, 3840].includes(options.maxEdge))
                        ? "custom"
                        : options.maxEdge
                    }
                    onChange={(e) => {
                      if (e.target.value === "custom") {
                        setTarget("custom");
                        update({
                          maxEdge:
                            options.maxEdge ||
                            Math.max(asset.width, asset.height),
                        });
                      } else {
                        setTarget("");
                        update({ maxEdge: +e.target.value });
                      }
                    }}
                  >
                    <option value="0">Original size</option>
                    {[1024, 1920, 2560, 3840].map((n) => (
                      <option key={n} value={n}>
                        Fit within {n} px
                      </option>
                    ))}
                    <option value="custom">Custom size</option>
                  </select>
                </label>
                {(target === "custom" ||
                  (options.maxEdge > 0 &&
                    ![1024, 1920, 2560, 3840].includes(options.maxEdge))) && (
                  <label>
                    Maximum pixels
                    <input
                      type="number"
                      min="1"
                      max="65535"
                      value={options.maxEdge || ""}
                      onChange={(e) =>
                        update({
                          maxEdge: Math.min(
                            65535,
                            Math.max(1, Math.round(+e.target.value)),
                          ),
                        })
                      }
                    />
                  </label>
                )}
                <div className="ie-rotate">
                  <span>Rotation</span>
                  <button
                    type="button"
                    onClick={() => update({ turn: (options.turn + 1) % 4 })}
                  >
                    <RotateCw size={15} />
                    {options.turn * 90}°
                  </button>
                </div>
                <label>
                  Watermark
                  <input
                    type="text"
                    maxLength={120}
                    placeholder="Optional text"
                    value={options.watermark}
                    onChange={(e) => update({ watermark: e.target.value })}
                  />
                </label>
                {selected.length > 1 && (
                  <button
                    type="button"
                    className="ie-apply"
                    onClick={() =>
                      setSettings((s) => ({
                        ...s,
                        ...Object.fromEntries(
                          selected.map((i) => [i.id, { ...options }]),
                        ),
                      }))
                    }
                  >
                    <Check size={15} />
                    Apply settings to {selected.length} selected
                  </button>
                )}
                <details
                  className="ie-metadata"
                  open={tool === "image-palette" || undefined}
                >
                  <summary>Colour palette</summary>
                  <ImageAnalysis url={result?.url || asset.url} />
                </details>
                <details
                  className="ie-metadata"
                  open={tool === "image-metadata" || undefined}
                >
                  <summary>Original metadata</summary>
                  <dl>
                    {Object.entries({
                      Format: formatLabel(asset.type),
                      Dimensions: asset.width + " × " + asset.height,
                      "File size": asset.file.size.toLocaleString() + " bytes",
                      ...Object.fromEntries(
                        Object.entries(asset.metadata).filter(
                          ([label]) => label !== "width" && label !== "height",
                        ),
                      ),
                    }).map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
                <div className="ie-summary">
                  <strong>Output</strong>
                  <span aria-live="polite">
                    {result
                      ? result.width +
                        " × " +
                        result.height +
                        " · " +
                        imageBytes(result.blob.size)
                      : previewing
                        ? "Rendering…"
                        : "Preview unavailable"}
                  </span>
                </div>
                <button
                  type="button"
                  className="ie-primary ie-download"
                  disabled={!result || !!busy}
                  onClick={() =>
                    result &&
                    downloadImage(
                      result.blob,
                      outputName(asset.file.name, result.blob.type),
                    )
                  }
                >
                  <Download size={16} />
                  Download image
                </button>
                <details className="ie-metadata">
                  <summary>More export options</summary>
                  <div className="creative-tools">
                    <button
                      type="button"
                      onClick={() => downloadImage(asset.file, asset.file.name)}
                    >
                      Download original
                    </button>
                    <button
                      type="button"
                      disabled={!result}
                      onClick={async () => {
                        try {
                          if (
                            !navigator.clipboard?.write ||
                            typeof ClipboardItem === "undefined"
                          )
                            throw Error();
                          const blob =
                            result?.blob.type === "image/png"
                              ? result.blob
                              : (
                                  await processImage(asset.file, {
                                    ...options,
                                    format: "image/png",
                                  })
                                ).blob;
                          await navigator.clipboard.write([
                            new ClipboardItem({ "image/png": blob }),
                          ]);
                          setCopied("Image copied.");
                        } catch {
                          setCopied(
                            "The clipboard is unavailable. Use Download image.",
                          );
                        }
                      }}
                    >
                      Copy image
                    </button>
                  </div>
                  <small role="status">{copied}</small>
                </details>
                {items.length > 1 && (
                  <button
                    type="button"
                    disabled={!selected.length || !!busy}
                    onClick={() => void batch()}
                  >
                    <ArrowDownToLine size={15} />
                    Export selected ({selected.length})
                  </button>
                )}
              </aside>
            </div>
          )}
        </>
      )}
    </section>
  );
}
