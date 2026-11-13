"use client";
import { useEffect, useRef, useState } from "react";
type Mode =
  "Smooth" | "Brighten" | "Whiten" | "Tint" | "Heal" | "Clone" | "Restore";
type Point = { x: number; y: number };
export default function RetouchStudio({
  file,
  onApply,
}: {
  file: File;
  onApply: (file: File) => void;
}) {
  const view = useRef<HTMLCanvasElement>(null),
    original = useRef<HTMLCanvasElement | null>(null),
    base = useRef<HTMLCanvasElement | null>(null),
    history = useRef<ImageData[]>([]),
    last = useRef<Point | null>(null),
    anchor = useRef<Point | null>(null),
    delta = useRef<Point>({ x: 0, y: 0 });
  const [mode, setMode] = useState<Mode>("Smooth"),
    [size, setSize] = useState(5),
    [opacity, setOpacity] = useState(55),
    [color, setColor] = useState("#984a69"),
    [sample, setSample] = useState(false),
    [sampled, setSampled] = useState(false),
    [count, setCount] = useState(0),
    [note, setNote] = useState(""),
    [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    const url = URL.createObjectURL(file),
      im = new Image();
    im.src = url;
    setReady(false);
    setCount(0);
    setSampled(false);
    anchor.current = null;
    history.current = [];
    im.decode()
      .then(() => {
        if (!live || !view.current) return;
        const dest = view.current;
        const scale = Math.min(
          1,
          Math.sqrt(8000000 / (im.naturalWidth * im.naturalHeight)),
        );
        dest.width = Math.max(1, Math.round(im.naturalWidth * scale));
        dest.height = Math.max(1, Math.round(im.naturalHeight * scale));
        const ctx = dest.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw Error("Canvas unavailable.");
        ctx.drawImage(im, 0, 0, dest.width, dest.height);
        original.current = document.createElement("canvas");
        original.current.width = dest.width;
        original.current.height = dest.height;
        original.current.getContext("2d")!.drawImage(dest, 0, 0);
        setReady(true);
        setNote(
          scale < 1
            ? "Retouch working size: " +
                dest.width +
                " × " +
                dest.height +
                " (8 MP limit)."
            : "",
        );
      })
      .catch(() => {
        if (live) setNote("Could not decode this photo.");
      });
    return () => {
      live = false;
      URL.revokeObjectURL(url);
      history.current = [];
      original.current = null;
      base.current = null;
    };
  }, [file]);
  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = e.currentTarget,
      r = c.getBoundingClientRect();
    return {
      x: Math.max(
        0,
        Math.min(c.width - 1, ((e.clientX - r.left) * c.width) / r.width),
      ),
      y: Math.max(
        0,
        Math.min(c.height - 1, ((e.clientY - r.top) * c.height) / r.height),
      ),
    };
  };
  function paint(p: Point) {
    const c = view.current,
      src = base.current;
    if (!c || !src) return;
    const ctx = c.getContext("2d")!,
      r = Math.max(2, (Math.min(c.width, c.height) * size) / 100),
      x = Math.max(0, Math.floor(p.x - r)),
      y = Math.max(0, Math.floor(p.y - r)),
      w = Math.min(c.width - x, Math.ceil(p.x + r) - x),
      h = Math.min(c.height - y, Math.ceil(p.y + r) - y);
    const pixels = ctx.getImageData(x, y, w, h),
      local = document.createElement("canvas");
    local.width = w;
    local.height = h;
    const lc = local.getContext("2d")!;
    if (mode === "Smooth") {
      // Pad the blur input beyond the brush bounds to avoid dark seams.
      const pad = Math.ceil(r * 0.45);
      const blur = document.createElement("canvas");
      blur.width = w + 2 * pad;
      blur.height = h + 2 * pad;
      const bc = blur.getContext("2d")!;
      bc.filter = "blur(" + Math.max(1, r * 0.12) + "px)";
      bc.drawImage(src, pad - x, pad - y);
      lc.drawImage(blur, -pad, -pad);
    } else if (mode === "Clone" || mode === "Heal") {
      lc.drawImage(src, -x + delta.current.x, -y + delta.current.y);
    } else if (mode === "Restore" && original.current)
      lc.drawImage(original.current, -x, -y);
    const patch = lc.getImageData(0, 0, w, h).data,
      d = pixels.data,
      hex = parseInt(color.slice(1), 16),
      tint = [hex >> 16, (hex >> 8) & 255, hex & 255];
    const correction = [0, 0, 0];
    if (mode === "Heal") {
      const center =
        Math.min(w * h - 1, Math.floor(h / 2) * w + Math.floor(w / 2)) * 4;
      for (let k = 0; k < 3; k++)
        correction[k] = (d[center + k] - patch[center + k]) * 0.65;
    }
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const idx = (j * w + i) * 4,
          dist = Math.hypot(x + i - p.x, y + j - p.y) / r;
        if (dist >= 1) continue;
        const a = ((1 - dist ** 2) ** 2 * opacity) / 100,
          l = 0.2126 * d[idx] + 0.7152 * d[idx + 1] + 0.0722 * d[idx + 2];
        for (let k = 0; k < 3; k++) {
          const old = d[idx + k];
          let v = patch[idx + k];
          if (mode === "Brighten") v = old + (255 - old) * 0.4;
          else if (mode === "Whiten")
            v = l * 0.65 + old * 0.35 + (255 - l) * 0.22;
          else if (mode === "Tint") v = tint[k] * (0.32 + (l / 255) * 0.68);
          else if (mode === "Heal") v += correction[k];
          if ((mode === "Clone" || mode === "Heal") && !patch[idx + 3])
            continue;
          d[idx + k] = old + (v - old) * a;
        }
      }
    ctx.putImageData(pixels, x, y);
  }
  return (
    <section className="creative-panel">
      <header>
        <div>
          <h3>Retouch brush</h3>
          <p>
            Paint directly on the preview. Heal and Clone use a sample point
            from the photo.
          </p>
        </div>
      </header>
      <div className="creative-tools">
        {(
          [
            "Smooth",
            "Brighten",
            "Whiten",
            "Tint",
            "Heal",
            "Clone",
            "Restore",
          ] as Mode[]
        ).map((m) => (
          <button
            key={m}
            aria-pressed={m === mode}
            onClick={() => {
              setMode(m);
              setSample(false);
            }}
          >
            {m}
          </button>
        ))}
      </div>
      <div className="creative-tools">
        <label>
          Brush size{" "}
          <input
            type="range"
            min="1"
            max="18"
            value={size}
            onChange={(e) => setSize(+e.target.value)}
          />
        </label>
        <label>
          Opacity{" "}
          <input
            type="range"
            min="1"
            max="100"
            value={opacity}
            onChange={(e) => setOpacity(+e.target.value)}
          />
        </label>
        {mode === "Tint" && (
          <label>
            Tint colour{" "}
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
          </label>
        )}
        {["Clone", "Heal"].includes(mode) && (
          <button aria-pressed={sample} onClick={() => setSample(!sample)}>
            {sample
              ? "Tap a sample point"
              : sampled
                ? "Change sample point"
                : "Set sample point"}
          </button>
        )}
      </div>
      <div className="retouch-stage">
        <canvas
          aria-label="Retouch photo canvas"
          ref={view}
          onPointerDown={(e) => {
            if (!ready || !view.current || !e.isPrimary) return;
            const p = pos(e),
              c = view.current;
            if (
              sample ||
              (["Heal", "Clone"].includes(mode) && !anchor.current)
            ) {
              anchor.current = p;
              setSample(false);
              setSampled(true);
              setNote("Sample selected. Paint the area to repair.");
              return;
            }
            const ctx = c.getContext("2d")!;
            const limit = Math.max(
              1,
              Math.min(12, Math.floor(64000000 / (c.width * c.height * 4))),
            );
            history.current = history.current.slice(
              -(limit - 1) || history.current.length,
            );
            history.current.push(ctx.getImageData(0, 0, c.width, c.height));
            setCount(history.current.length);
            const b = document.createElement("canvas");
            b.width = c.width;
            b.height = c.height;
            b.getContext("2d")!.drawImage(c, 0, 0);
            base.current = b;
            last.current = p;
            if (anchor.current)
              delta.current = {
                x: p.x - anchor.current.x,
                y: p.y - anchor.current.y,
              };
            c.setPointerCapture(e.pointerId);
            paint(p);
          }}
          onPointerMove={(e) => {
            if (!last.current || !e.isPrimary) return;
            const p = pos(e),
              l = last.current,
              n = Math.ceil(
                Math.hypot(p.x - l.x, p.y - l.y) /
                  Math.max(
                    1,
                    (Math.min(e.currentTarget.width, e.currentTarget.height) *
                      size) /
                      300,
                  ),
              );
            for (let i = 1; i <= n; i++)
              paint({
                x: l.x + ((p.x - l.x) * i) / n,
                y: l.y + ((p.y - l.y) * i) / n,
              });
            last.current = p;
          }}
          onLostPointerCapture={() => {
            last.current = null;
            base.current = null;
          }}
        />
      </div>
      <div className="creative-tools">
        <button
          disabled={!count}
          onClick={() => {
            const prev = history.current.pop();
            if (prev) view.current?.getContext("2d")?.putImageData(prev, 0, 0);
            setCount(history.current.length);
          }}
        >
          Undo stroke
        </button>
        <button
          disabled={!ready}
          onClick={() =>
            view.current?.toBlob((b) => {
              if (b)
                onApply(new File([b], "retouched.png", { type: "image/png" }));
            }, "image/png")
          }
        >
          Apply retouch
        </button>
      </div>
      <p role="status">{note}</p>
    </section>
  );
}
