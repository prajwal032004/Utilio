export function readList(key: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem("utlio:" + key) || "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}
export function saveList(key: string, v: string[]) {
  try {
    localStorage.setItem("utlio:" + key, JSON.stringify(v));
    window.dispatchEvent(new Event("utlio-data"));
  } catch {}
}
export function toggleSaved(slug: string) {
  const s = readList("saved");
  saveList(
    "saved",
    s.includes(slug) ? s.filter((v) => v !== slug) : [slug, ...s],
  );
}
export type Entry = {
  slug: string;
  name: string;
  category: string;
  description: string;
};
let pending: Promise<Entry[]> | undefined;
export function index(): Promise<Entry[]> {
  return (pending ??= fetch("/directory.json")
    .then((r) => {
      if (!r.ok) throw Error();
      return r.json();
    })
    .catch((e) => {
      pending = undefined;
      throw e;
    }));
}
