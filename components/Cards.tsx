"use client";
import ImageToolIcon from './ImageToolIcon';
import { LazyMotion, domAnimation, m, useReducedMotion } from "framer-motion";
import { useToolFilter } from "./ToolFilter";
import {devicePrefs} from "../lib/device";
import { recordVisit } from "../lib/activity";
import { useState, useEffect } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Braces,
  FileStack,
  Scissors,
  ImageDown,
  Scaling,
  Calculator,
  CaseSensitive,
  Palette,
  Code2,
  Ruler,
  LockKeyhole,
  FileText,
  Image as ImageIcon,
} from "lucide-react";
import { toggleSaved, readList, type Entry } from "../lib/local";
const icons = [
  FileStack,
  ImageDown,
  Braces,
  Scaling,
  Scissors,
  CaseSensitive,
  Calculator,
  Palette,
  Code2,
  Ruler,
  LockKeyhole,
  FileText,
];
const preferred = [
  "merge-pdf",
  "compress-image",
  "json-formatter",
  "resize-image",
  "split-pdf",
  "word-counter",
  "percentage-change",
  "hex-to-rgb",
  "base64-encoder",
];
export function Save({ slug }: { slug: string }) {
  const [on, set] = useState(false);
  useEffect(() => {
    const update = () => set(readList("saved").includes(slug));
    update();
    window.addEventListener("utlio-data", update);
    return () => window.removeEventListener("utlio-data", update);
  }, [slug]);
  return (
    <button
      className="save"
      aria-label={(on ? "Unsave " : "Save ") + slug}
      aria-pressed={on}
      onClick={() => toggleSaved(slug)}
    >
      <Bookmark size={15} fill={on ? "currentColor" : "none"} />
    </button>
  );
}
export function ToolCard({ t }: { t: Entry }) {
  let i = preferred.indexOf(t.slug);
  if (i < 0)
    i =
      t.category === "pdf"
        ? 0
        : t.category === "image"
          ? 1
          : [...t.category].reduce((s, c) => s + c.charCodeAt(0), 0) %
            icons.length;
  const Icon = icons[i];
  return (
    <article className={"toolcard tone" + (i % 6)}>
      <a href={"/tools/" + t.slug + "/"}>
        <span className="glyph">
          {t.category==='image'?<ImageToolIcon slug={t.slug}/>:<Icon size={21} />}
        </span>
        <div>
          <h3>{t.name}</h3>
          <p>{t.description}</p>
        </div>
      </a>
      <Save slug={t.slug} />
    </article>
  );
}
export function FeaturedTools({ items }: { items: Entry[] }) {
  const { tab, setTab } = useToolFilter();
  const reduced = useReducedMotion();
  return (
    <>
      <div className="tabs" aria-label="Filter popular tools">
        {["All", "PDF", "Image", "Developer", "Text"].map((n) => (
          <button key={n} aria-pressed={tab === n} onClick={() => setTab(n)}>
            {n === "All" ? "All tools" : n}
          </button>
        ))}
      </div>
      <LazyMotion features={domAnimation}>
        <m.div
          key={tab}
          className="toolgrid"
          initial={reduced ? false : { opacity: 0.7, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16 }}
        >
          {items
            .filter(
              (t) =>
                tab === "All" ||
                (tab === "PDF"
                  ? t.category === "pdf"
                  : tab === "Image"
                    ? t.category === "image"
                    : tab === "Text"
                      ? t.slug === "word-counter"
                      : [
                          "json-formatter",
                          "base64-encoder",
                          "hex-to-rgb",
                        ].includes(t.slug)),
            )
            .map((t) => (
              <ToolCard t={t} key={t.slug} />
            ))}
        </m.div>
      </LazyMotion>
    </>
  );
}
export function Track({ slug }: { slug: string }) {
  useEffect(() => {
    if(!devicePrefs().history)return;
    recordVisit(slug).catch(() => {});
    try {
      localStorage.setItem(
        "utlio:recent",
        JSON.stringify(
          [slug, ...readList("recent").filter((s) => s !== slug)].slice(0, 32),
        ),
      );
    } catch {}
  }, [slug]);
  return null;
}
