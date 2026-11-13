"use client";
import { useState, useEffect, useRef } from "react";
import * as D from "@radix-ui/react-dialog";
import {
  Search,
  Moon,
  Sun,
  Grid2X2,
  Bookmark,
  ArrowUpRight,
  Command,
  CornerDownLeft,
  X,
  Monitor,
  ShieldCheck,
} from "lucide-react";
import { clearActivity } from "../lib/activity";
import Install from "./Install";
import Brand from "./Brand";
import { index, readList, type Entry } from "../lib/local";
export function launchSearch() {
  window.dispatchEvent(new Event("utlio-search"));
}
export default function Shell() {
  const [open, setOpen] = useState(false),
    [dark, setDark] = useState(false),
    [all, setAll] = useState<Entry[]>([]),
    [q, setQ] = useState(""),
    [pos, setPos] = useState(0),
    [error, setError] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    setDark(document.documentElement.dataset.theme === "dark");
    let previous: Element | null = null;
    const show = () => {
      previous = document.activeElement;
      setOpen(true);
    };
    const close = () => {
      if (previous instanceof HTMLElement) previous.focus();
    };
    const hot = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        show();
      }
    };
    window.addEventListener("utlio-search", show);
    window.addEventListener("utlio-close", close);
    window.addEventListener("keydown", hot);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => {
      window.removeEventListener("utlio-search", show);
      window.removeEventListener("utlio-close", close);
      window.removeEventListener("keydown", hot);
    };
  }, []);
  useEffect(() => {
    if (open) {
      setError(false);
      index()
        .then(setAll)
        .catch(() => setError(true));
      setQ("");
      setPos(0);
    }
  }, [open]);
  const result = all
    .filter((t) =>
      (t.name + " " + t.category + " " + t.slug)
        .toLowerCase()
        .includes(q.toLowerCase().trim()),
    )
    .slice(0, 24);
  return (
    <>
      <header className="top">
        <div className="navwrap">
          <Brand />
          <span className="navline" />
          <a href="/directory/" className="navlink">
            <Grid2X2 size={15} /> All tools
          </a>
          <a href="/collection/" className="navlink">
            <Bookmark size={15} /> My toolkit
          </a>
          <div className="navright">
            <button className="navsearch" onClick={launchSearch}>
              <Search size={15} /> <span>Find a tool</span>
              <kbd>⌘ K</kbd>
            </button>
            <button
              className="theme iconbtn"
              aria-label={dark ? "Use light theme" : "Use dark theme"}
              onClick={() => {
                const next = !dark;
                setDark(next);
                document.documentElement.dataset.theme = next
                  ? "dark"
                  : "light";
                try {
                  localStorage.setItem("utlio:theme", next ? "dark" : "light");
                } catch {}
              }}
            >
              {dark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          </div>
        </div>
      </header>
      <D.Root open={open} onOpenChange={setOpen}>
        <D.Portal>
          <D.Overlay className="overlay" />
          <D.Content
            className="palette"
            aria-describedby={undefined}
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              ref.current?.focus();
            }}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              window.dispatchEvent(new Event("utlio-close"));
            }}
          >
            <D.Title className="sr">Find a tool</D.Title>
            <div className="paletteinput">
              <Search />
              <input
                ref={ref}
                aria-label="Search tools"
                value={q}
                placeholder="Search tools and workspaces…"
                onChange={(e) => {
                  setQ(e.target.value);
                  setPos(0);
                }}
                onKeyDown={(e) => {
                  if (["ArrowDown", "ArrowUp"].includes(e.key)) {
                    e.preventDefault();
                    const n = Math.max(
                      0,
                      Math.min(
                        result.length - 1,
                        pos + (e.key === "ArrowDown" ? 1 : -1),
                      ),
                    );
                    setPos(n);
                    document
                      .getElementById("hit-" + n)
                      ?.scrollIntoView({ block: "nearest" });
                  }
                  if (e.key === "Enter" && result[pos])
                    location.assign("/tools/" + result[pos].slug + "/");
                }}
              />
              <D.Close className="iconbtn" aria-label="Close search">
                <X size={16} />
              </D.Close>
            </div>
            <div className="hits">
              {result.map((t, i) => (
                <a
                  key={t.slug}
                  id={"hit-" + i}
                  data-active={i === pos}
                  href={"/tools/" + t.slug + "/"}
                >
                  {t.name}
                  <ArrowUpRight size={16} />
                </a>
              ))}
              {!result.length && (
                <p>
                  {error
                    ? "The tool index could not load. Open the directory to browse."
                    : all.length
                      ? "No matching tools. Try a different search."
                      : "Loading tools…"}
                </p>
              )}
            </div>
            <div className="palettefoot">
              <span>↑ ↓ Navigate</span>
              <span>
                <CornerDownLeft size={12} /> Open
              </span>
              <a href="/directory/">Browse all tools</a>
            </div>
          </D.Content>
        </D.Portal>
      </D.Root>
    </>
  );
}
export function Footer() {
  return (
    <footer>
      <div>
        <Brand />
        <span>Browser tools for everyday work.</span>
      </div>
      <nav>
        <Install />
        {["About", "Privacy", "Terms", "Contact", "Cookies"].map((n) => (
          <a key={n} href={"/" + n.toLowerCase() + "/"}>
            {n}
          </a>
        ))}
      </nav>
    </footer>
  );
}
export function HeroSearch() {
  return (
    <button className="herosearch" onClick={launchSearch}>
      <Search size={18} /> Search tools… <kbd>⌘ K</kbd>
    </button>
  );
}
export function Preferences() {
  const [note, setNote] = useState("");
  return (
    <>
      <button
        className="secondary"
        onClick={() => {
          try {
            void clearActivity().catch(() => {});
            Object.keys(localStorage)
              .filter((k) => k.startsWith("utlio:"))
              .forEach((k) => localStorage.removeItem(k));
            setNote(
              "Local preferences and saved tools cleared. Reload to apply the default theme.",
            );
          } catch {
            setNote("Storage is unavailable in this browser.");
          }
        }}
      >
        Clear local preferences
      </button>
      <p role="status">{note}</p>
    </>
  );
}
