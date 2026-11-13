"use client";
import { useState, useEffect, useMemo } from "react";
import { Search } from "lucide-react";
import { index, readList, type Entry } from "../lib/local";
import { ToolCard } from "./Cards";
export default function Directory({
  initial = [],
  mode = "all",
}: {
  initial?: Entry[];
  mode?: "all" | "local" | "recent";
}) {
  const [all, setAll] = useState<Entry[]>(initial),
    [q, setQ] = useState(""),
    [p, setP] = useState(0),
    [view, setView] = useState("saved"),
    [local, setLocal] = useState<string[]>([]),
    [error, setError] = useState(false);
  useEffect(() => {
    index()
      .then(setAll)
      .catch(() => setError(true));
  }, []);
  useEffect(() => {
    const update = () =>
      setLocal(readList(mode === "recent" ? "recent" : view));
    update();
    window.addEventListener("utlio-data", update);
    return () => window.removeEventListener("utlio-data", update);
  }, [view, mode]);
  const matches = useMemo(() => {
    const items =
      mode === "all"
        ? all
        : local.flatMap((s) => all.find((t) => t.slug === s) || []);
    return items.filter((t) =>
      (t.name + " " + t.category + " " + t.slug)
        .toLowerCase()
        .includes(q.toLowerCase().trim()),
    );
  }, [all, local, q, mode]);
  const page = Math.max(0, Math.min(p, Math.ceil(matches.length / 24) - 1));
  if (mode === "recent" && !matches.length) return null;
  return (
    <section>
      {mode === "recent" ? (
        <h2 className="subheading">Recently used</h2>
      ) : (
        <>
          {mode === "local" && (
            <div className="tabs">
              {["saved", "recent"].map((v) => (
                <button
                  key={v}
                  aria-pressed={view === v}
                  onClick={() => {
                    setView(v);
                    setP(0);
                  }}
                >
                  {v === "saved" ? "Saved tools" : "Recently used"}
                </button>
              ))}
            </div>
          )}
          <div className="toolbar">
            <Search aria-hidden size={17} />
            <input
              className="filterinput"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setP(0);
              }}
              placeholder="Filter tools by name or category…"
              aria-label="Filter tools"
            />
            <small aria-live="polite">{matches.length} results</small>
          </div>
        </>
      )}
      {error && (
        <p role="alert">
          The full tool index could not load. Browse the category links below.
        </p>
      )}
      <div className="toolgrid">
        {matches
          .slice(page * 24, page * 24 + (mode === "recent" ? 3 : 24))
          .map((t) => (
            <ToolCard key={t.slug} t={t} />
          ))}
      </div>
      {matches.length === 0 && (
        <p className="lead">
          {q
            ? "No tools match your search."
            : view === "saved"
              ? "Use the bookmark on a tool to save it here."
              : "Tools you open will appear here."}
        </p>
      )}
      {matches.length > 24 && mode !== "recent" && (
        <div className="pager">
          <button
            className="secondary"
            disabled={!page}
            onClick={() => setP(page - 1)}
          >
            Previous
          </button>
          Page {page + 1} of {Math.ceil(matches.length / 24)}
          <button
            className="secondary"
            disabled={(page + 1) * 24 >= matches.length}
            onClick={() => setP(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </section>
  );
}
