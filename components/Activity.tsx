"use client";
import { useEffect, useState } from "react";
import { frequent } from "../lib/activity";
import { index, type Entry } from "../lib/local";
import { ToolCard } from "./Cards";
export default function Activity() {
  const [items, setItems] = useState<Entry[]>([]);
  useEffect(() => {
    frequent()
      .then(async (ids) => {
        if (!ids.length) return;
        const all = await index();
        setItems(ids.flatMap((s) => all.find((t) => t.slug === s) || []));
      })
      .catch(() => {});
  }, []);
  return items.length ? (
    <section className="homepart">
      <h2 className="subheading">Trending in your toolkit</h2>
      <p className="lead">Your most-used tools this week.</p>
      <div className="toolgrid">
        {items.map((t) => (
          <ToolCard key={t.slug} t={t} />
        ))}
      </div>
    </section>
  ) : null;
}
