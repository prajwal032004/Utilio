export interface PageEntry {
  id: string;
  source: string;
  index: number;
  rotation: number;
  crop?: [number, number, number, number];
}
export type SplitMode = "all" | "selection" | "interval" | "ranges";
export function outputGroups(
  pages: PageEntry[],
  selected: Set<string>,
  mode: SplitMode,
  interval: number,
  ranges: string,
): PageEntry[][] {
  if (!pages.length) throw new Error("Add a PDF to continue.");
  if (mode === "all") return [pages];
  if (mode === "selection") {
    const result = pages.filter((p) => selected.has(p.id));
    if (!result.length) throw new Error("Select at least one page to extract.");
    return [result];
  }
  if (mode === "interval") {
    if (!Number.isSafeInteger(interval) || interval < 1)
      throw new Error("Enter a whole number of pages per file.");
    const groups = [];
    for (let i = 0; i < pages.length; i += interval)
      groups.push(pages.slice(i, i + interval));
    return groups;
  }
  const groups = ranges.split(";");
  if (groups.length > pages.length)
    throw new Error("Use at most one output file per input page.");
  return groups.map((group) => {
    const result: PageEntry[] = [];
    const seen = new Set<number>();
    for (const part of group.split(",")) {
      const match = /^(\d+)\s*(?:-\s*(\d+))?$/.exec(part.trim());
      if (!match)
        throw new Error(
          "Use commas within a file and semicolons between files, e.g. 1-3,5;4.",
        );
      const from = Number(match[1]),
        to = Number(match[2] ?? match[1]);
      if (from < 1 || to > pages.length || to < from)
        throw new Error("A range is outside the document or runs backwards.");
      for (let n = from; n <= to; n++)
        if (!seen.has(n)) {
          seen.add(n);
          result.push(pages[n - 1]);
        }
    }
    return result;
  });
}
export function moveBefore(
  pages: PageEntry[],
  ids: Set<string>,
  target?: string,
) {
  if (target && ids.has(target)) return pages;
  const moved = pages.filter((p) => ids.has(p.id));
  const rest = pages.filter((p) => !ids.has(p.id));
  const index = target ? rest.findIndex((p) => p.id === target) : rest.length;
  if (!moved.length || index < 0) return pages;
  return [...rest.slice(0, index), ...moved, ...rest.slice(index)];
}
export interface History {
  pages: PageEntry[];
  past: PageEntry[][];
  future: PageEntry[][];
}
export const emptyHistory: History = { pages: [], past: [], future: [] };
export function historyReducer(
  h: History,
  action:
    | { type: "undo" | "redo" | "reset" }
    | { type: "replace"; pages: PageEntry[] },
): History {
  if (action.type === "reset") return emptyHistory;
  if (action.type === "replace")
    return {
      pages: action.pages,
      past: [...h.past.slice(-29), h.pages],
      future: [],
    };
  if (action.type === "undo" && h.past.length)
    return {
      pages: h.past[h.past.length - 1],
      past: h.past.slice(0, -1),
      future: [h.pages, ...h.future],
    };
  if (action.type === "redo" && h.future.length)
    return {
      pages: h.future[0],
      past: [...h.past, h.pages],
      future: h.future.slice(1),
    };
  return h;
}
