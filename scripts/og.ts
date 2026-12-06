/**
 * Generates Open Graph images for every page, plus the README / GitHub banners.
 *
 *   tsx scripts/og.ts            -> writes out/og/**.png (run after `next build`)
 *   tsx scripts/og.ts --banner   -> writes docs/banner.png and docs/social-preview.png
 *
 * Text is converted to vector paths with fontkit, so the output never depends on
 * fonts installed on the build machine.
 */
import fs from "node:fs/promises";
import { readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import fontkit from "@pdf-lib/fontkit";
import { tools, categories, categoryMap } from "../lib/registry";
import { siteInfo } from "../lib/site-info";

const root = path.resolve(__dirname, "..");
const load = (p: string) => fontkit.create(readFileSync(path.join(root, p)));
const fs_ = "node_modules/@fontsource/";
const F = {
  black: load(fs_ + "manrope/files/manrope-latin-800-normal.woff"),
  bold: load(fs_ + "manrope/files/manrope-latin-700-normal.woff"),
  semi: load(fs_ + "manrope/files/manrope-latin-600-normal.woff"),
  body: load(fs_ + "manrope/files/manrope-latin-500-normal.woff"),
  serif: load(fs_ + "instrument-serif/files/instrument-serif-latin-400-italic.woff"),
  hand: load("app/fonts/MyCustomFont.ttf"),
};
const fallbacks = [
  load(fs_ + "noto-sans/files/noto-sans-latin-500-normal.woff"),
  load(fs_ + "noto-sans/files/noto-sans-latin-ext-500-normal.woff"),
  load(fs_ + "noto-sans/files/noto-sans-greek-500-normal.woff"),
];
type Font = ReturnType<typeof load>;

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://utilio-six.vercel.app")
  .replace(/^https?:\/\//, "")
  .replace(/\/$/, "");

/* ---------- text → svg paths ---------- */
function runs(text: string, font: Font) {
  const out: { font: Font; text: string }[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    const f = font.hasGlyphForCodePoint(cp)
      ? font
      : fallbacks.find((x) => x.hasGlyphForCodePoint(cp));
    if (!f) continue;
    const last = out[out.length - 1];
    if (last && last.font === f) last.text += ch;
    else out.push({ font: f, text: ch });
  }
  return out;
}
function measure(text: string, font: Font, size: number, track = 0) {
  let w = 0;
  for (const r of runs(text, font)) {
    const g = r.font.layout(r.text);
    w += (g.advanceWidth / r.font.unitsPerEm) * size + g.glyphs.length * track;
  }
  return w;
}
function textPath(text: string, font: Font, size: number, x: number, y: number, track = 0) {
  let d = "",
    cx = x;
  for (const r of runs(text, font)) {
    const s = size / r.font.unitsPerEm,
      g = r.font.layout(r.text);
    g.glyphs.forEach((glyph: any, i: number) => {
      d += glyph.path.scale(s, -s).translate(cx + (g.positions[i].xOffset * s), y).toSVG();
      cx += g.positions[i].xAdvance * s + track;
    });
  }
  return { d, width: cx - x };
}
function wrap(text: string, font: Font, size: number, max: number, lines: number) {
  const words = text.split(/\s+/),
    out: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? cur + " " + w : w;
    if (measure(next, font, size) <= max || !cur) cur = next;
    else {
      out.push(cur);
      cur = w;
    }
  }
  if (cur) out.push(cur);
  if (out.length > lines) {
    const kept = out.slice(0, lines);
    let last = kept[lines - 1];
    while (last && measure(last + "…", font, size) > max) last = last.replace(/\s*\S+$/, "");
    kept[lines - 1] = last.replace(/[,.;:–-]$/, "") + "…";
    return kept;
  }
  return out;
}
const p = (d: string, fill: string, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
const handText = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, "");

/* ---------- shared artwork ---------- */
const MARK = `<path d="M4 8.5 12.5 4v19.5l7.5 4.3 7.5-4.3V12l8.5-4.7v21L20 37.4 4 28.3Z" fill="#9f82ff"/><path d="m16 6.8 8.2-4.5v18L16 25Z" fill="#cbbcff"/>`;

async function background(W: number, H: number) {
  const dots: string[] = [];
  for (let x = 24; x < W; x += 32) for (let y = 24; y < H; y += 32) dots.push(`M${x} ${y}h1.4v1.4h-1.4z`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#16121f"/><stop offset="1" stop-color="#241d38"/></linearGradient>
    <radialGradient id="g1" cx="${W * 0.82}" cy="${H * 0.1}" r="${W * 0.55}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#7853ef" stop-opacity=".55"/><stop offset="1" stop-color="#7853ef" stop-opacity="0"/></radialGradient>
    <radialGradient id="g2" cx="${W * 0.05}" cy="${H * 1.05}" r="${W * 0.45}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#3fb6c9" stop-opacity=".22"/><stop offset="1" stop-color="#3fb6c9" stop-opacity="0"/></radialGradient>
    <linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".09"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#bg)"/>
  <rect width="100%" height="100%" fill="url(#g1)"/>
  <rect width="100%" height="100%" fill="url(#g2)"/>
  <path d="${dots.join("")}" fill="#ffffff" fill-opacity=".07"/>
  <rect x="0" y="${H - 104}" width="${W}" height="1" fill="url(#fade)"/>
  <rect x="14" y="14" width="${W - 28}" height="${H - 28}" rx="22" fill="none" stroke="#ffffff" stroke-opacity=".08"/>
</svg>`;
  const ribbonW = Math.round(W * 0.5);
  const ribbon = await sharp(path.join(root, "public/art/ribbon.svg"), { density: 300 })
    .resize(ribbonW)
    .ensureAlpha(0.42)
    .png()
    .toBuffer();
  // fade the ribbon's alpha so it sits behind text quietly
  const { data, info } = await sharp(ribbon).raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) data[i] = Math.round(data[i] * 0.5);
  const faded = await sharp(data, { raw: info }).png().toBuffer();
  return sharp(Buffer.from(svg))
    .composite([{ input: faded, left: W - ribbonW + Math.round(W * 0.03), top: Math.round(H * 0.2) }])
    .png()
    .toBuffer();
}

/* ---------- card layout ---------- */
type Card = {
  eyebrow: string;
  title: string;
  accent?: string; // italic serif phrase appended on its own line
  description: string;
  note: string; // handwritten lowercase note
  url: string;
};

function overlay(W: number, H: number, c: Card) {
  const pad = Math.round(W * 0.06);
  const parts: string[] = [];
  // brand
  parts.push(`<g transform="translate(${pad} ${pad - 6}) scale(1.15)">${MARK}</g>`);
  parts.push(p(textPath("UTLIO", F.black, 34, pad + 54, pad + 30, -1.4).d, "#fbf9ff"));
  // badge
  const badge = "PRIVATE · IN YOUR BROWSER";
  const bw = measure(badge, F.bold, 14, 1.8) + 44;
  const bx = W - pad - bw;
  parts.push(`<rect x="${bx}" y="${pad - 2}" width="${bw}" height="38" rx="19" fill="#ffffff" fill-opacity=".06" stroke="#b393f2" stroke-opacity=".55"/>`);
  parts.push(`<circle cx="${bx + 20}" cy="${pad + 17}" r="4" fill="#7ee0a1"/>`);
  parts.push(p(textPath(badge, F.bold, 14, bx + 32, pad + 22, 1.8).d, "#e5dcff"));

  // eyebrow
  let y = Math.round(H * 0.33);
  parts.push(`<rect x="${pad}" y="${y - 6}" width="26" height="2" fill="#b393f2"/>`);
  parts.push(p(textPath(c.eyebrow.toUpperCase(), F.bold, 16, pad + 38, y, 3).d, "#cfbaef"));

  // title (auto-fit)
  const maxW = W * 0.74;
  let size = 82,
    lines: string[] = [];
  for (; size >= 46; size -= 4) {
    lines = wrap(c.title, F.bold, size, maxW, 9);
    const total = lines.length + (c.accent ? 1 : 0);
    if (total <= (c.accent ? 3 : 2) || (size <= 58 && total <= 3)) break;
  }
  lines = wrap(c.title, F.bold, size, maxW, c.accent ? 2 : 3);
  y += Math.round(size * 1.12) + 6;
  for (const line of lines) {
    parts.push(p(textPath(line, F.bold, size, pad - 3, y, -size * 0.045).d, "#fbf9ff"));
    y += Math.round(size * 1.04);
  }
  if (c.accent) {
    parts.push(p(textPath(c.accent, F.serif, size * 1.12, pad - 2, y, -0.5).d, "#c2a6fb"));
    y += Math.round(size * 1.04);
  }
  // description
  y += 4;
  const dsize = Math.round(W * 0.0215);
  for (const line of wrap(c.description, F.body, dsize, W * 0.6, y > H * 0.7 ? 1 : 2)) {
    parts.push(p(textPath(line, F.body, dsize, pad, y).d, "#cdc6da"));
    y += Math.round(dsize * 1.45);
  }

  // footer: handwritten note + url
  const fy = H - 46;
  const note = handText(c.note);
  const nt = textPath(note, F.hand, 40, pad, fy, 0);
  parts.push(p(nt.d, "#d7c6ff"));
  parts.push(`<path d="M${pad} ${fy + 12} C ${pad + nt.width * 0.3} ${fy + 18}, ${pad + nt.width * 0.7} ${fy + 8}, ${pad + nt.width + 6} ${fy + 14}" stroke="#9f82ff" stroke-width="3" stroke-linecap="round" fill="none"/>`);
  const room = W - pad * 2 - nt.width - 60;
  const ut = measure(c.url, F.semi, 20) <= room ? c.url : SITE;
  const uw = measure(ut, F.semi, 20);
  parts.push(p(textPath(ut, F.semi, 20, W - pad - uw, fy - 4).d, "#ab9fc6"));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${parts.join("")}</svg>`;
}

async function render(bg: Buffer, W: number, H: number, c: Card, file: string) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const img = sharp(bg).composite([{ input: Buffer.from(overlay(W, H, c)) }]);
  await (file.endsWith(".png")
    ? img.png({ compressionLevel: 9 })
    : img.jpeg({ quality: 80, mozjpeg: true })
  ).toFile(file);
}

async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) await fn(items[i++]);
    }),
  );
}

const count = tools.length.toLocaleString("en-US");
const toolCount = (slug: string) => tools.filter((t) => t.category === slug).length;

/* ---------- README / GitHub banners ---------- */
async function banners() {
  const W = 1280,
    H = 640;
  const bg = await background(W, H);
  await render(
    bg,
    W,
    H,
    {
      eyebrow: `The tool library · ${count} tools`,
      title: "Your everyday",
      accent: "toolkit.",
      description: `Private browser tools for PDFs, images, local AI, text, maths and ${categories.length} conversion categories. Nothing is uploaded.`,
      note: "made by prajwal",
      url: SITE,
    },
    path.join(root, "docs/banner.png"),
  );
  await fs.copyFile(path.join(root, "docs/banner.png"), path.join(root, "docs/social-preview.png"));
  console.log("Wrote docs/banner.png and docs/social-preview.png");
}

/* ---------- per-page OG images ---------- */
async function ogImages(outDir: string) {
  const W = 1200,
    H = 630;
  const bg = await background(W, H);
  const jobs: { card: Card; file: string }[] = [
    {
      file: "home.jpg",
      card: {
        eyebrow: "The tool library",
        title: "Your everyday",
        accent: "toolkit.",
        description: `${count} private tools for PDFs, images and conversions.`,
        note: "no uploads ever",
        url: SITE,
      },
    },
    {
      file: "directory.jpg",
      card: {
        eyebrow: `Directory · ${categories.length} categories`,
        title: "Every tool,",
        accent: "one directory.",
        description: `Browse and search all ${count} UTLIO tools by category, from PDF and image studios to unit converters.`,
        note: "find it fast",
        url: SITE + "/directory",
      },
    },
    ...Object.entries(siteInfo).map(([slug, e]) => ({
      file: `pages/${slug}.jpg`,
      card: {
        eyebrow: "UTLIO",
        title: e.title,
        description: e.intro,
        note: "private by design",
        url: `${SITE}/${slug}`,
      },
    })),
    ...categories.map((c) => ({
      file: `categories/${c.slug}.jpg`,
      card: {
        eyebrow: `Category · ${toolCount(c.slug)} tools`,
        title: c.name,
        description: c.description,
        note: "runs in your browser",
        url: `${SITE}/categories/${c.slug}`,
      },
    })),
    ...tools.map((t) => ({
      file: `tools/${t.slug}.jpg`,
      card: {
        eyebrow: categoryMap.get(t.category)?.name ?? "Tool",
        title: t.name,
        description: t.description,
        note: "free and private",
        url: `${SITE}/tools/${t.slug}`,
      },
    })),
  ];
  const start = Date.now();
  await pool(jobs, 8, ({ card, file }) => render(bg, W, H, card, path.join(outDir, file)));
  console.log(`Generated ${jobs.length} Open Graph images in ${((Date.now() - start) / 1000).toFixed(1)}s`);
}

const i = process.argv.indexOf("--out");
(process.argv.includes("--banner")
  ? banners()
  : ogImages(path.resolve(root, i > -1 ? process.argv[i + 1] : "out/og"))
).catch((e) => {
  console.error(e);
  process.exit(1);
});
