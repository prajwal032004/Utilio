"use client";
import { useEffect, useState } from "react";
export default function ImageAnalysis({ url }: { url: string }) {
  const [colours, set] = useState<string[]>([]),
    [note, setNote] = useState("");
  useEffect(() => {
    let live = true;
    const img = new Image();
    img.src = url;
    set([]);
    img
      .decode()
      .then(() => {
        if (!live) return;
        const scale = Math.min(1, 128 / Math.max(img.width, img.height)),
          c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        const ctx = c.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const p = ctx.getImageData(0, 0, c.width, c.height).data,
          hist = new Map<number, number[]>();
        for (let i = 0; i < p.length; i += 4) {
          if (p[i + 3] < 128) continue;
          const key =
              (p[i] >> 4) * 256 + (p[i + 1] >> 4) * 16 + (p[i + 2] >> 4),
            bin = hist.get(key) || [0, 0, 0, 0];
          bin[0]++;
          bin[1] += p[i];
          bin[2] += p[i + 1];
          bin[3] += p[i + 2];
          hist.set(key, bin);
        }
        const picked: number[][] = [];
        for (const [n, r, g, b] of [...hist.values()].sort(
          (a, b) => b[0] - a[0],
        )) {
          const v = [r / n, g / n, b / n];
          if (
            picked.every((p) => Math.hypot(...p.map((x, k) => x - v[k])) >= 38)
          )
            picked.push(v);
          if (picked.length === 6) break;
        }
        set(
          picked.map(
            (v) =>
              "#" +
              v
                .map((x) => Math.round(x).toString(16).padStart(2, "0"))
                .join("")
                .toUpperCase(),
          ),
        );
      })
      .catch(() => {
        if (live) setNote("Could not sample this preview.");
      });
    return () => {
      live = false;
    };
  }, [url]);
  return (
    <div className="palette-analysis">
      <strong>Dominant colours</strong>
      <div>
        {colours.map((c) => (
          <button
            key={c}
            title={"Copy " + c}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(c);
                setNote(c + " copied.");
              } catch {
                setNote(c);
              }
            }}
          >
            <span style={{ background: c }} />
            {c}
          </button>
        ))}
      </div>
      <small role="status">{note}</small>
    </div>
  );
}
