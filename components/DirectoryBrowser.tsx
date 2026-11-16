"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Search,
  Layers,
  ChevronDown,
  X,
  LayoutGrid,
  ArrowLeft,
  ArrowRight,
  Check,
  ArrowUpRight,
} from "lucide-react";
import { index, type Entry } from "../lib/local";
import { ToolCard } from "./Cards";
import "./directory-browser.css";
type Category = { slug: string; name: string; count: number };
type Filter = { category: string; q: string; page: number };
const initialFilter: Filter = { category: "", q: "", page: 1 },
  size = 24;
function Categories({
  categories,
  active,
  select,
  total,
}: {
  categories: Category[];
  active: string;
  select: (slug: string) => void;
  total: number;
}) {
  const [filter, setFilter] = useState("");
  const rows = categories.filter((c) =>
    c.name.toLowerCase().includes(filter.trim().toLowerCase()),
  );
  const link = (slug: string, name: string, count: number) => (
    <a
      key={slug}
      href={slug ? "/categories/" + slug + "/" : "/directory/"}
      aria-current={slug === active ? "true" : undefined}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        select(slug);
      }}
    >
      {!slug && <LayoutGrid size={16} />}
      <span>{name}</span>
      {active === slug && <Check size={13} />}
      <small>{count.toLocaleString("en-US")}</small>
    </a>
  );
  return (
    <>
      <label className="db-search db-category-search">
        <Search size={16} />
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Find a category"
          aria-label="Find a category"
        />
        {filter && (
          <button
            aria-label="Clear category search"
            onClick={() => setFilter("")}
          >
            <X size={14} />
          </button>
        )}
      </label>
      <nav className="db-list" aria-label="Tool categories">
        {!filter.trim() && link("", "All tools", total)}
        {rows.map((c) => link(c.slug, c.name, c.count))}
        {!rows.length && <p>No matching categories.</p>}
      </nav>
    </>
  );
}
export default function DirectoryBrowser({
  categories,
  initial,
  total,
}: {
  categories: Category[];
  initial: Entry[];
  total: number;
}) {
  const [all, setAll] = useState(initial),
    [loaded, setLoaded] = useState(false),
    [error, setError] = useState(false),
    [attempt, setAttempt] = useState(0),
    [filter, setFilter] = useState<Filter>(initialFilter),
    [open, setOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null),
    category = categories.find((c) => c.slug === filter.category),
    title = category?.name || "All tools";
  useEffect(() => {
    let live = true;
    index()
      .then((items) => {
        if (live) {
          setAll(items);
          setLoaded(true);
          setError(false);
        }
      })
      .catch(() => {
        if (live) setError(true);
      });
    return () => {
      live = false;
    };
  }, [attempt]);
  useEffect(() => {
    const restore = () => {
      const params = new URLSearchParams(location.search),
        slug = params.get("category") || "",
        page = Number(params.get("page"));
      setFilter({
        category: categories.some((c) => c.slug === slug) ? slug : "",
        q: params.get("q") || "",
        page: Number.isSafeInteger(page) && page > 0 ? page : 1,
      });
    };
    restore();
    window.addEventListener("popstate", restore);
    const viewport = matchMedia("(min-width: 821px)");
    const resize = () => {
      if (viewport.matches) setOpen(false);
    };
    viewport.addEventListener("change", resize);
    return () => {
      window.removeEventListener("popstate", restore);
      viewport.removeEventListener("change", resize);
    };
  }, [categories]);
  function change(next: Filter, replace = false) {
    const url = new URL(location.href);
    for (const k of ["category", "q", "page"]) url.searchParams.delete(k);
    if (next.category) url.searchParams.set("category", next.category);
    if (next.q) url.searchParams.set("q", next.q);
    if (next.page > 1) url.searchParams.set("page", String(next.page));
    if (replace) history.replaceState(null, "", url);
    else if (url.href !== location.href) history.pushState(null, "", url);
    setFilter(next);
  }
  function select(slug: string) {
    change({ ...filter, category: slug, page: 1 });
    setOpen(false);
  }
  const matches = useMemo(() => {
    const words = filter.q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return all.filter(
      (t) =>
        (!filter.category || filter.category === t.category) &&
        words.every((w) =>
          (t.name + " " + t.slug + " " + t.category).toLowerCase().includes(w),
        ),
    );
  }, [all, filter.category, filter.q]);
  const pages = Math.max(1, Math.ceil(matches.length / size)),
    page = Math.min(filter.page, pages),
    start = (page - 1) * size;
  function go(n: number) {
    change({ ...filter, page: n });
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "start" });
  }
  const navigation = { categories, active: filter.category, select, total };
  return (
    <div className="db-layout" id="categories">
      <aside className="db-sidebar">
        <h2>
          <Layers size={17} /> Categories
        </h2>
        <Categories {...navigation} />
      </aside>
      <section className="db-results" aria-label="Directory results">
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger className="db-picker">
            <Layers size={17} />
            <span>Categories</span>
            <b>{title}</b>
            <ChevronDown size={16} />
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="db-scrim" />
            <Dialog.Content className="db-sheet" aria-describedby={undefined}>
              <header>
                <Dialog.Title>Browse categories</Dialog.Title>
                <Dialog.Close aria-label="Close categories">
                  <X size={19} />
                </Dialog.Close>
              </header>
              <Categories {...navigation} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <div className="db-results-head">
          <h2 ref={heading} tabIndex={-1}>
            {title}
          </h2>
          {category && (
            <a href={"/categories/" + category.slug + "/"}>
              Category page <ArrowUpRight size={14} />
            </a>
          )}
        </div>
        <label className="db-search db-tool-search">
          <Search size={18} />
          <input
            aria-label="Search tools"
            placeholder={
              category
                ? "Search within " + category.name + "…"
                : "Search all tools…"
            }
            value={filter.q}
            onChange={(e) =>
              change({ ...filter, q: e.target.value, page: 1 }, true)
            }
          />
          {filter.q && (
            <button
              aria-label="Clear tool search"
              onClick={() => change({ ...filter, q: "", page: 1 }, true)}
            >
              <X size={16} />
            </button>
          )}
        </label>
        <p className="db-count" aria-live="polite">
          {loaded
            ? matches.length
              ? "Showing " +
                (start + 1) +
                "–" +
                Math.min(start + size, matches.length) +
                " of " +
                matches.length.toLocaleString("en-US") +
                " tools"
              : "0 tools"
            : error
              ? "Partial directory"
              : "Loading directory…"}
        </p>
        {error && (
          <p role="alert">
            The full directory could not load.{" "}
            <button
              className="secondary"
              onClick={() => {
                setError(false);
                setAttempt((n) => n + 1);
              }}
            >
              Retry
            </button>
          </p>
        )}
        <div className="toolgrid">
          {matches.slice(start, start + size).map((t) => (
            <ToolCard key={t.slug} t={t} />
          ))}
        </div>
        {loaded && !matches.length && (
          <div className="db-empty">
            <Search size={24} />
            <h3>No matching tools</h3>
            <p>Try a different name or choose another category.</p>
            <button
              className="secondary"
              onClick={() => change({ ...filter, q: "", page: 1 })}
            >
              Clear search
            </button>
          </div>
        )}
        {pages > 1 && (
          <nav className="db-pages" aria-label="Directory pages">
            <button disabled={page === 1} onClick={() => go(page - 1)}>
              <ArrowLeft size={15} /> Previous
            </button>
            <span>
              Page {page} of {pages}
            </span>
            <button disabled={page === pages} onClick={() => go(page + 1)}>
              Next <ArrowRight size={15} />
            </button>
          </nav>
        )}
      </section>
    </div>
  );
}
