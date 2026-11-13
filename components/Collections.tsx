"use client";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useEffect, useState } from "react";
import { index, readList, type Entry } from "../lib/local";
import { ToolCard } from "./Cards";
type Group = { id: string; name: string; slugs: string[] };
export default function Collections() {
  const [groups, setGroups] = useState<Group[]>([]),
    [pick, setPick] = useState(""),
    [list, setList] = useState<Entry[]>([]),
    [msg, setMsg] = useState("");
  const { register, handleSubmit, reset } = useForm<{ name: string }>();
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem("utlio:collections") || "[]");
      if (Array.isArray(v))
        setGroups(
          v.filter(
            (g) =>
              g &&
              typeof g.id === "string" &&
              typeof g.name === "string" &&
              Array.isArray(g.slugs),
          ),
        );
    } catch {}
    index()
      .then(setList)
      .catch(() => {});
  }, []);
  function save(v: Group[]) {
    try {
      localStorage.setItem("utlio:collections", JSON.stringify(v));
      setGroups(v);
    } catch {
      setMsg("This browser could not save your collection.");
    }
  }
  return (
    <section>
      <h2 className="subheading">Collections</h2>
      <form
        className="toolbar"
        onSubmit={handleSubmit(({ name }) => {
          const value = z.string().trim().min(1).max(70).safeParse(name);
          if (!value.success) {
            setMsg("Enter a name between 1 and 70 characters.");
            return;
          }
          setMsg("");
          const g = {
            id: crypto.randomUUID(),
            name: value.data,
            slugs: readList("saved"),
          };
          save([...groups, g]);
          reset();
          setPick(g.id);
        })}
      >
        <input
          className="filterinput"
          aria-label="Collection name"
          placeholder="Name a collection of your saved tools"
          required
          maxLength={70}
          {...register("name", { required: true })}
        />
        <button className="secondary">Save collection</button>
      </form>
      <div className="tabs">
        {groups.map((g) => (
          <button
            key={g.id}
            aria-pressed={pick === g.id}
            onClick={() => setPick(g.id)}
          >
            {g.name}
          </button>
        ))}
      </div>
      {groups
        .filter((g) => g.id === pick)
        .map((g) => (
          <div key={g.id}>
            <div className="toolbar">
              <span>{g.slugs.length} tools</span>
              <button
                className="secondary"
                onClick={() =>
                  save(
                    groups.map((v) =>
                      v.id === g.id ? { ...v, slugs: readList("saved") } : v,
                    ),
                  )
                }
              >
                Update from saved tools
              </button>
              <button
                className="secondary"
                onClick={() => save(groups.filter((v) => v.id !== g.id))}
              >
                Remove collection
              </button>
            </div>
            <div className="toolgrid">
              {g.slugs.flatMap((s) => {
                const t = list.find((v) => v.slug === s);
                return t ? <ToolCard key={s} t={t} /> : [];
              })}
            </div>
          </div>
        ))}
      <p role="status">{msg}</p>
    </section>
  );
}
