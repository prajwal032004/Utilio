"use client";
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Crop,
  Download,
  FilePlus2,
  FileStack,
  FolderOpen,
  GripVertical,
  LoaderCircle,
  Maximize,
  Minus,
  Plus,
  Redo2,
  RotateCw,
  ScanLine,
  ShieldCheck,
  Trash2,
  Undo2,
  X,
  ZoomIn,
} from "lucide-react";
import { PdfCanvas } from "./pdf-canvas";
import {
  emptyHistory,
  historyReducer,
  moveBefore,
  outputGroups,
} from "./pdf-model";
import type { PageEntry, SplitMode } from "./pdf-model";
import "./pdf-editor.css";

interface Source {
  file: File;
  doc: PDFDocumentProxy;
}
function uid() {
  return crypto.randomUUID();
}
function size(bytes: number) {
  return bytes < 1048576
    ? Math.ceil(bytes / 1024) + " KB"
    : (bytes / 1048576).toFixed(1) + " MB";
}
const maxBytes = 256 * 1048576;

export default function PdfEditor({
  tool = "pdf-workspace",
}: {
  tool?: string;
}) {
  const [state, dispatch] = useReducer(historyReducer, emptyHistory);
  const { pages } = state;
  const sources = useRef(new Map<string, Source>());
  const [chosen, setChosen] = useState(new Set<string>());
  const [focus, setFocus] = useState("");
  const [compare, setCompare] = useState(false);
  const rail = useRef<HTMLDivElement>(null);
  const [railStart, setRailStart] = useState(0);
  const [mobileRail, setMobileRail] = useState(false);
  const active = pages.find((p) => p.id === focus) ?? pages[0];
  const selected = new Set(
    pages.filter((p) => chosen.has(p.id)).map((p) => p.id),
  );
  const anchor = useRef("");
  const input = useRef<HTMLInputElement>(null);
  const viewer = useRef<HTMLDivElement>(null);
  const exporter = useRef<Worker | null>(null);
  const busyRef = useRef(false);
  const alive = useRef(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState<"page" | "width">("page");
  const [bounds, setBounds] = useState({ w: 640, h: 520 });
  const [mode, setMode] = useState<SplitMode>(
    tool === "split-pdf"
      ? "interval"
      : tool === "extract-pdf"
        ? "selection"
        : "all",
  );
  const [interval, setIntervalValue] = useState(1);
  const [ranges, setRanges] = useState("");
  const [crop, setCrop] = useState(false);
  const [margin, setMargin] = useState(5);
  const [previewGroup, setPreviewGroup] = useState(0);
  const [inspectOutput, setInspectOutput] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [notice, setNotice] = useState("");
  const dragIds = useRef(new Set<string>());
  const pan = useRef<{
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);
  const held = useRef(new Map<number, { x: number; y: number }>());
  const unlock = () => {
    busyRef.current = false;
    setBusy("");
  };
  const fail = useCallback((message: string) => setError(message), []);
  let groups: PageEntry[][] = [],
    validation = "";
  try {
    groups = outputGroups(pages, selected, mode, interval, ranges);
  } catch (e) {
    validation = (e as Error).message;
  }
  const groupIdx = Math.min(previewGroup, Math.max(0, groups.length - 1));
  const visiblePages = inspectOutput ? (groups[groupIdx] ?? []) : pages;
  const shown = inspectOutput
    ? visiblePages[Math.min(previewIndex, visiblePages.length - 1)]
    : active;
  const index = visiblePages.findIndex((p) => p.id === shown?.id);
  const setScale = (value: number) =>
    setZoom(Math.max(0.25, Math.min(5, value)));
  const choose = (p: PageEntry, additive = false, range = false) => {
    setFocus(p.id);
    setCompare(false);
    if (range && pages.some((item) => item.id === anchor.current)) {
      const a = pages.findIndex((p) => p.id === anchor.current),
        b = pages.indexOf(p);
      const ids = pages
        .slice(Math.min(a, b), Math.max(a, b) + 1)
        .map((p) => p.id);
      setChosen(new Set(additive ? [...selected, ...ids] : ids));
    } else {
      const next = additive ? new Set(selected) : new Set<string>();
      if (additive && next.has(p.id)) next.delete(p.id);
      else next.add(p.id);
      setChosen(next);
      anchor.current = p.id;
    }
  };
  const go = (n: number) => {
    const dest = Math.min(visiblePages.length - 1, Math.max(0, n));
    if (!visiblePages[dest]) return;
    if (inspectOutput) setPreviewIndex(dest);
    else choose(visiblePages[dest]);
    viewer.current?.scrollTo(0, 0);
  };
  const replace = (next: PageEntry[]) => {
    dispatch({ type: "replace", pages: next });
    setNotice("");
    setInspectOutput(false);
    setCompare(false);
  };
  const remove = () => {
    if (!selected.size || inspectOutput) return;
    const next = pages.filter((p) => !selected.has(p.id));
    const survivor = next[Math.min(Math.max(0, index), next.length - 1)];
    replace(next);
    setChosen(new Set(survivor ? [survivor.id] : []));
    setFocus(survivor?.id ?? "");
  };
  const rotate = () =>
    replace(
      pages.map((p) =>
        selected.has(p.id) ? { ...p, rotation: (p.rotation + 90) % 360 } : p,
      ),
    );
  const duplicate = () => {
    const copies: string[] = [];
    replace(
      pages.flatMap((p) => {
        if (!selected.has(p.id)) return [p];
        const id = uid();
        copies.push(id);
        return [p, { ...p, id }];
      }),
    );
    setChosen(new Set(copies));
    setFocus(copies[0]);
  };
  const move = (direction: -1 | 1) => {
    const pos = pages
      .map((p, i) => (selected.has(p.id) ? i : -1))
      .filter((i) => i >= 0);
    if (!pos.length) return;
    const target = direction < 0 ? pos[0] - 1 : pos[pos.length - 1] + 2;
    if (target < 0 || target > pages.length) return;
    replace(moveBefore(pages, selected, pages[target]?.id));
  };
  useEffect(() => {
    alive.current = true;
    const map = sources.current;
    return () => {
      alive.current = false;
      exporter.current?.terminate();
      for (const s of map.values()) void s.doc.loadingTask.destroy();
      map.clear();
    };
  }, []);
  useEffect(() => {
    const used = new Set(
      [...state.pages, ...state.past.flat(), ...state.future.flat()].map(
        (p) => p.source,
      ),
    );
    if (busyRef.current) return;
    for (const [id, s] of sources.current)
      if (!used.has(id)) {
        void s.doc.loadingTask.destroy();
        sources.current.delete(id);
      }
  }, [state]);
  const hasPages = !!pages.length;
  useEffect(() => {
    const query = window.matchMedia("(max-width:650px)");
    const update = () => {
      setMobileRail(query.matches);
      setRailStart(0);
    };
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  const itemSize = mobileRail ? 66 : 132;
  const firstThumb = Math.min(railStart, Math.max(0, pages.length - 1));
  const lastThumb = Math.min(firstThumb + 25, pages.length);
  useEffect(() => {
    const box = rail.current;
    if (!box || !active) return;
    const i = pages.findIndex((p) => p.id === active.id);
    const offset = mobileRail ? box.scrollLeft : box.scrollTop;
    const viewport = mobileRail ? box.clientWidth : box.clientHeight;
    if (i * itemSize < offset || (i + 1) * itemSize > offset + viewport) {
      if (mobileRail) box.scrollLeft = i * itemSize;
      else box.scrollTop = i * itemSize;
    }
  }, [active, pages, mobileRail, itemSize]);
  useEffect(() => {
    const box = viewer.current;
    if (!box) return;
    const update = () =>
      setBounds({
        w: Math.max(80, box.clientWidth - 48),
        h: Math.max(100, box.clientHeight - 48),
      });
    const observer = new ResizeObserver(update);
    observer.observe(box);
    update();
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        setZoom((z) =>
          Math.max(0.25, Math.min(5, z * Math.exp(-e.deltaY * 0.008))),
        );
      }
    };
    box.addEventListener("wheel", wheel, { passive: false });
    return () => {
      observer.disconnect();
      box.removeEventListener("wheel", wheel);
    };
  }, [hasPages]);
  async function add(files: File[]) {
    if (busyRef.current || !files.length) return;
    busyRef.current = true;
    setBusy("Opening documents…");
    setError("");
    setNotice("");
    const staged: [string, Source][] = [];
    const added: PageEntry[] = [];
    try {
      const total =
        [...sources.current.values()].reduce((n, s) => n + s.file.size, 0) +
        files.reduce((n, f) => n + f.size, 0);
      if (total > maxBytes)
        throw new Error(
          "This workspace supports up to 256 MB of source files. Open a smaller batch.",
        );
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf-assets/pdf.worker.min.mjs";
      for (const [n, file] of files.entries()) {
        if (!alive.current) return;
        setBusy("Opening " + (n + 1) + " of " + files.length + "…");
        if (!(await file.slice(0, 1024).text()).includes("%PDF-"))
          throw new Error(file.name + " has no valid PDF header.");
        const task = pdfjs.getDocument({
          data: await file.arrayBuffer(),
          cMapUrl: "/pdf-assets/cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/pdf-assets/standard_fonts/",
          wasmUrl: "/pdf-assets/wasm/",
          iccUrl: "/pdf-assets/iccs/",
          enableXfa: false,
        });
        let doc: PDFDocumentProxy;
        try {
          doc = await task.promise;
        } catch (e) {
          await task.destroy();
          throw e;
        }
        const id = uid();
        staged.push([id, { file, doc }]);
        if (pages.length + added.length + doc.numPages > 10000)
          throw new Error(
            "This workspace supports up to 10,000 pages per session.",
          );
        const info = (await doc.getMetadata()).info as {
          EncryptFilterName?: string;
          IsAcroFormPresent?: boolean;
          IsXFAPresent?: boolean;
        };
        if (info.EncryptFilterName)
          throw new Error(file.name + " is encrypted. Open an unlocked copy.");
        if (info.IsAcroFormPresent || info.IsXFAPresent)
          throw new Error(
            file.name +
              " contains an interactive form. Print it to a flat PDF before editing.",
          );
        for (let i = 0; i < doc.numPages; i++)
          added.push({ id: uid(), source: id, index: i, rotation: 0 });
      }
      if (!alive.current) return;
      for (const [id, s] of staged) sources.current.set(id, s);
      staged.length = 0;
      replace([...pages, ...added]);
      setChosen(new Set([added[0].id]));
      setFocus(added[0].id);
      anchor.current = added[0].id;
    } catch (e) {
      if (alive.current)
        setError(
          (e as Error).name === "PasswordException"
            ? "This PDF is password protected. Open an unlocked copy."
            : (e as Error).message || "Unable to read this PDF.",
        );
    } finally {
      for (const [, s] of staged) void s.doc.loadingTask.destroy();
      if (alive.current) unlock();
    }
  }
  async function applyCrop() {
    if (!active || busyRef.current) return;
    busyRef.current = true;
    setBusy("Applying crop…");
    try {
      const next: PageEntry[] = [];
      for (const p of pages) {
        if (!alive.current) return;
        if (!selected.has(p.id)) {
          next.push(p);
          continue;
        }
        const src = await sources.current
          .get(p.source)!
          .doc.getPage(p.index + 1);
        const [x0, y0, x1, y1] = src.view;
        const m = margin / 100,
          w = x1 - x0,
          h = y1 - y0;
        next.push({
          ...p,
          crop: [x0 + w * m, y0 + h * m, w * (1 - 2 * m), h * (1 - 2 * m)],
        });
      }
      if (alive.current) {
        replace(next);
        setCrop(false);
      }
    } catch (e) {
      fail((e as Error).message);
    } finally {
      if (alive.current) unlock();
    }
  }
  async function save() {
    if (busyRef.current || !groups.length) return;
    busyRef.current = true;
    setBusy("Preparing download…");
    setError("");
    try {
      const worker = new Worker(
        new URL("./pdf-export.worker.ts", import.meta.url),
        { type: "module" },
      );
      exporter.current = worker;
      const stop = () => {
        worker.terminate();
        exporter.current = null;
        unlock();
      };
      worker.onerror = () => {
        stop();
        fail("The export worker stopped. Try exporting a smaller selection.");
      };
      worker.onmessage = ({ data }) => {
        if (data.error) {
          stop();
          fail(data.error);
          return;
        }
        if (data.bytes) {
          const multi = groups.length > 1;
          const url = URL.createObjectURL(
            new Blob([data.bytes], {
              type: multi ? "application/zip" : "application/pdf",
            }),
          );
          const link = document.createElement("a");
          link.href = url;
          link.download = multi ? "utlio-split.zip" : "utlio-document.pdf";
          document.body.appendChild(link);
          link.click();
          link.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 30000);
          setNotice(
            multi ? "Your split documents are ready." : "Your PDF is ready.",
          );
          stop();
        } else setBusy("Writing pages · " + data.done + "/" + data.total);
      };
      worker.postMessage({
        groups,
        files: new Map([...sources.current].map(([id, s]) => [id, s.file])),
      });
    } catch (e) {
      exporter.current?.terminate();
      unlock();
      fail((e as Error).message);
    }
  }
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        busyRef.current ||
        e.altKey ||
        !(e.target instanceof HTMLElement) ||
        e.target.closest(
          "input,select,textarea,[contenteditable=true],[role=dialog]",
        ) ||
        !panel.current?.contains(e.target)
      )
        return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        dispatch({ type: e.shiftKey ? "redo" : "undo" });
      } else if (mod && e.key.toLowerCase() === "a" && !inspectOutput) {
        e.preventDefault();
        setChosen(new Set(pages.map((p) => p.id)));
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        remove();
      } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        go(index + (e.key === "ArrowRight" ? 1 : -1));
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  const blocked = !!busy || inspectOutput || !selected.size;
  return (
    <section
      className="pdf-editor"
      ref={panel}
      tabIndex={-1}
      aria-label="PDF editor"
      aria-busy={!!busy}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node))
          setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files.length) void add([...e.dataTransfer.files]);
      }}
    >
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept="application/pdf,.pdf"
        onChange={(e) => {
          void add(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      {error && (
        <div className="pdf-feedback error" role="alert">
          {error}
          <button aria-label="Dismiss error" onClick={() => setError("")}>
            <X size={16} />
          </button>
        </div>
      )}
      {!pages.length ? (
        <div className={"pdf-drop" + (dragging ? " highlight" : "")}>
          <div className="pdf-drop-art">
            <FileStack size={44} strokeWidth={1.35} />
          </div>
          <h2>Bring your pages together</h2>
          <p>Drop your PDFs here to merge, split, or arrange their pages.</p>
          <button
            className="pdf-primary"
            disabled={!!busy}
            onClick={() => input.current?.click()}
          >
            <FolderOpen size={17} /> Choose PDF files
          </button>
          <small>
            <ShieldCheck size={14} /> Processed on your device · Up to 256 MB
          </small>
          {!!state.past.length && (
            <button
              disabled={!!busy}
              onClick={() => dispatch({ type: "undo" })}
            >
              <Undo2 size={15} /> Undo last edit
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="pdf-toolbar">
            <button disabled={!!busy} onClick={() => input.current?.click()}>
              <FilePlus2 size={16} /> Add PDFs
            </button>
            <button
              disabled={!!busy || !state.past.length}
              title="Undo (Ctrl/⌘ Z)"
              aria-label="Undo"
              onClick={() => dispatch({ type: "undo" })}
            >
              <Undo2 size={17} />
            </button>
            <button
              disabled={!!busy || !state.future.length}
              title="Redo (Ctrl/⌘ Shift Z)"
              aria-label="Redo"
              onClick={() => dispatch({ type: "redo" })}
            >
              <Redo2 size={17} />
            </button>
            <span className="pdf-count">
              {pages.length} pages ·{" "}
              {size(
                [...new Set(pages.map((p) => p.source))].reduce(
                  (sum, id) => sum + sources.current.get(id)!.file.size,
                  0,
                ),
              )}{" "}
              input
            </span>
            <button
              className="pdf-primary"
              disabled={!!busy || !groups.length}
              onClick={save}
            >
              <Download size={16} /> Download{" "}
              {groups.length > 1 ? "ZIP" : "PDF"}
            </button>
          </div>
          <div className="pdf-layout">
            <aside className="pdf-rail" aria-label="Page thumbnails">
              <div className="pdf-rail-label">
                Pages <span>{pages.length}</span>
              </div>
              <div
                className="pdf-thumbs"
                ref={rail}
                onScroll={(e) =>
                  setRailStart(
                    Math.max(
                      0,
                      Math.floor(
                        (mobileRail
                          ? e.currentTarget.scrollLeft
                          : e.currentTarget.scrollTop) / itemSize,
                      ) - 3,
                    ),
                  )
                }
              >
                {firstThumb > 0 && (
                  <div
                    aria-hidden="true"
                    style={{
                      flex: "0 0 " + (firstThumb * itemSize - 8) + "px",
                    }}
                  />
                )}
                {pages.slice(firstThumb, lastThumb).map((p, offset) => {
                  const i = firstThumb + offset;
                  return (
                    <div
                      key={p.id}
                      className={
                        "pdf-thumb" +
                        (selected.has(p.id) ? " selected" : "") +
                        (shown?.id === p.id ? " current" : "")
                      }
                      draggable={!busy && !inspectOutput}
                      onDragStart={(e) => {
                        dragIds.current = selected.has(p.id)
                          ? new Set(selected)
                          : new Set([p.id]);
                        e.dataTransfer.setData("text/x-utlio-page", p.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onDragOver={(e) => {
                        if (
                          e.dataTransfer.types.includes("text/x-utlio-page")
                        ) {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = "move";
                        }
                      }}
                      onDrop={(e) => {
                        if (
                          !busy &&
                          !inspectOutput &&
                          e.dataTransfer.types.includes("text/x-utlio-page")
                        ) {
                          e.preventDefault();
                          e.stopPropagation();
                          replace(moveBefore(pages, dragIds.current, p.id));
                        }
                      }}
                    >
                      <button
                        className="pdf-thumb-main"
                        disabled={!!busy || inspectOutput}
                        aria-label={"View page " + (i + 1)}
                        title={sources.current.get(p.source)?.file.name}
                        onClick={(e) =>
                          choose(p, e.ctrlKey || e.metaKey, e.shiftKey)
                        }
                      >
                        <PdfCanvas
                          doc={sources.current.get(p.source)!.doc}
                          entry={p}
                          width={84}
                          height={92}
                          thumb
                        />
                        <span>
                          <GripVertical size={12} />
                          {i + 1}
                        </span>
                      </button>
                      <button
                        className="pdf-tick"
                        disabled={!!busy || inspectOutput}
                        aria-label={"Select page " + (i + 1)}
                        aria-pressed={selected.has(p.id)}
                        onClick={() => choose(p, true)}
                      >
                        {selected.has(p.id) && <Check size={11} />}
                      </button>
                    </div>
                  );
                })}
                {lastThumb < pages.length && (
                  <div
                    aria-hidden="true"
                    style={{
                      flex:
                        "0 0 " +
                        ((pages.length - lastThumb) * itemSize - 8) +
                        "px",
                    }}
                  />
                )}
              </div>
            </aside>
            <div className="pdf-center">
              <div className="pdf-actions">
                <span>{selected.size} selected</span>
                <button
                  disabled={blocked}
                  title="Move earlier"
                  aria-label="Move earlier"
                  onClick={() => move(-1)}
                >
                  <ArrowUp size={15} />
                </button>
                <button
                  disabled={blocked}
                  title="Move later"
                  aria-label="Move later"
                  onClick={() => move(1)}
                >
                  <ArrowDown size={15} />
                </button>
                <button
                  disabled={blocked}
                  title="Rotate clockwise"
                  aria-label="Rotate clockwise"
                  onClick={rotate}
                >
                  <RotateCw size={15} />
                </button>
                <button
                  disabled={blocked}
                  title="Duplicate selected pages"
                  aria-label="Duplicate selected pages"
                  onClick={duplicate}
                >
                  <Copy size={15} />
                </button>
                <button
                  disabled={blocked}
                  title="Crop selected pages"
                  aria-label="Crop selected pages"
                  onClick={() => setCrop(!crop)}
                >
                  <Crop size={15} />
                </button>
                {shown &&
                  (!!shown.rotation || shown.crop) &&
                  !inspectOutput && (
                    <button
                      aria-pressed={compare}
                      onClick={() => setCompare(!compare)}
                    >
                      {compare ? "Show edited" : "Show original"}
                    </button>
                  )}
                <button
                  disabled={blocked}
                  title="Delete selected pages"
                  aria-label="Delete selected pages"
                  onClick={remove}
                >
                  <Trash2 size={15} />
                </button>
              </div>
              {crop && (
                <div className="pdf-crop">
                  <label>
                    Trim each edge{" "}
                    <input
                      type="range"
                      min="0"
                      max="40"
                      step=".5"
                      value={margin}
                      onChange={(e) => setMargin(Number(e.target.value))}
                    />{" "}
                    {margin}%
                  </label>
                  <button disabled={blocked} onClick={applyCrop}>
                    Apply
                  </button>
                  <button
                    aria-label="Close crop settings"
                    onClick={() => setCrop(false)}
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
              <div
                ref={viewer}
                className="pdf-stage"
                tabIndex={0}
                aria-label="Page viewer. Drag to pan, pinch to zoom, or use arrow keys to navigate."
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  const el = e.currentTarget;
                  el.setPointerCapture(e.pointerId);
                  held.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
                  const [a, b] = [...held.current.values()];
                  if (b) {
                    pinch.current = {
                      distance: Math.hypot(a.x - b.x, a.y - b.y),
                      zoom,
                    };
                    pan.current = null;
                  } else
                    pan.current = {
                      x: e.clientX,
                      y: e.clientY,
                      left: el.scrollLeft,
                      top: el.scrollTop,
                    };
                }}
                onPointerMove={(e) => {
                  if (!held.current.has(e.pointerId)) return;
                  held.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
                  const [a, b] = [...held.current.values()];
                  if (b && pinch.current && pinch.current.distance > 0)
                    setScale(
                      (pinch.current.zoom * Math.hypot(a.x - b.x, a.y - b.y)) /
                        pinch.current.distance,
                    );
                  else if (pan.current) {
                    e.currentTarget.scrollLeft =
                      pan.current.left + pan.current.x - e.clientX;
                    e.currentTarget.scrollTop =
                      pan.current.top + pan.current.y - e.clientY;
                  }
                }}
                onLostPointerCapture={(e) => {
                  held.current.delete(e.pointerId);
                  pinch.current = null;
                  pan.current = null;
                }}
              >
                {shown && (
                  <div className="pdf-paper">
                    <PdfCanvas
                      doc={sources.current.get(shown.source)!.doc}
                      entry={
                        compare && !inspectOutput
                          ? { ...shown, rotation: 0, crop: undefined }
                          : shown
                      }
                      trim={
                        crop && selected.has(shown.id) && !compare
                          ? margin / 100
                          : undefined
                      }
                      width={bounds.w * zoom}
                      height={fit === "page" ? bounds.h * zoom : undefined}
                      onError={fail}
                    />
                  </div>
                )}
              </div>
              <div className="pdf-viewtools">
                <button
                  aria-label="Previous page"
                  disabled={index < 1}
                  onClick={() => go(index - 1)}
                >
                  <ChevronLeft size={15} />
                </button>
                <form
                  className="pdf-jump"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const field = e.currentTarget.elements.namedItem(
                      "page",
                    ) as HTMLInputElement;
                    go(Number(field.value) - 1);
                    field.blur();
                  }}
                >
                  <input
                    key={(shown?.id ?? "") + "-" + index}
                    aria-label="Jump to page"
                    name="page"
                    type="number"
                    min={1}
                    max={visiblePages.length}
                    defaultValue={index + 1}
                  />
                  <span>/ {visiblePages.length}</span>
                </form>
                <button
                  aria-label="Next page"
                  disabled={index >= visiblePages.length - 1}
                  onClick={() => go(index + 1)}
                >
                  <ChevronRight size={15} />
                </button>
                <i />
                <button
                  aria-label="Zoom out"
                  disabled={zoom <= 0.25}
                  onClick={() => setScale(zoom / 1.25)}
                >
                  <Minus size={15} />
                </button>
                <span>{Math.round(zoom * 100)}%</span>
                <button
                  aria-label="Zoom in"
                  disabled={zoom >= 5}
                  onClick={() => setScale(zoom * 1.25)}
                >
                  <Plus size={15} />
                </button>
                <button
                  title="Fit page"
                  aria-label="Fit page"
                  aria-pressed={fit === "page" && zoom === 1}
                  onClick={() => {
                    setFit("page");
                    setScale(1);
                  }}
                >
                  <Maximize size={15} />
                </button>
                <button
                  title="Fit width"
                  aria-label="Fit width"
                  aria-pressed={fit === "width" && zoom === 1}
                  onClick={() => {
                    setFit("width");
                    setScale(1);
                  }}
                >
                  <ScanLine size={15} />
                </button>
              </div>
            </div>
          </div>
          <div className="pdf-output">
            <label>
              Output{" "}
              <select
                disabled={!!busy}
                value={mode}
                onChange={(e) => {
                  setMode(e.target.value as SplitMode);
                  setInspectOutput(false);
                  setPreviewIndex(0);
                  setPreviewGroup(0);
                }}
              >
                <option value="all">All pages in one PDF</option>
                <option value="selection">Extract selected pages</option>
                <option value="interval">Split every N pages</option>
                <option value="ranges">Custom page groups</option>
              </select>
            </label>
            {mode === "interval" && (
              <label>
                Pages per file
                <input
                  type="number"
                  min={1}
                  max={pages.length}
                  value={interval || ""}
                  onChange={(e) => setIntervalValue(Number(e.target.value))}
                />
              </label>
            )}
            {mode === "ranges" && (
              <label>
                Page groups
                <input
                  type="text"
                  placeholder="1-3,5;4"
                  value={ranges}
                  onChange={(e) => setRanges(e.target.value)}
                />
              </label>
            )}
            <button
              disabled={!!busy || (!groups.length && !inspectOutput)}
              aria-pressed={inspectOutput}
              onClick={() => {
                setInspectOutput(!inspectOutput);
                setCompare(false);
                setCrop(false);
                setPreviewIndex(0);
              }}
            >
              <ZoomIn size={15} />
              {inspectOutput ? "Return to editing" : "Preview output"}
            </button>
            {inspectOutput && groups.length > 1 && (
              <label>
                Output file
                <input
                  type="number"
                  min={1}
                  max={groups.length}
                  value={groupIdx + 1}
                  onChange={(e) => {
                    setPreviewGroup(
                      Math.max(
                        0,
                        Math.min(groups.length - 1, Number(e.target.value) - 1),
                      ),
                    );
                    setPreviewIndex(0);
                  }}
                />
              </label>
            )}
            <small>
              {validation ||
                groups.length +
                  " " +
                  (groups.length === 1 ? "PDF" : "PDFs in ZIP") +
                  " · " +
                  groups.reduce((n, g) => n + g.length, 0) +
                  " output pages"}
            </small>
          </div>
        </>
      )}
      {busy && (
        <div className="pdf-progress" role="status">
          <LoaderCircle size={16} />
          {busy}
        </div>
      )}
      {notice && (
        <div className="pdf-feedback" role="status">
          <Check size={16} />
          {notice}
        </div>
      )}
    </section>
  );
}
