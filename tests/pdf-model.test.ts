import assert from "node:assert/strict";
import test from "node:test";
import {
  emptyHistory,
  historyReducer,
  moveBefore,
  outputGroups,
} from "../components/pdf-model.ts";
const pages = Array.from({ length: 6 }, (_, i) => ({
  id: String(i + 1),
  source: i % 2 ? "b" : "a",
  index: i,
  rotation: 0,
}));
const ids = (entries: typeof pages) => entries.map((p) => p.id);
test("selected pages export in editor order across input documents", () => {
  assert.deepEqual(
    ids(outputGroups(pages, new Set(["4", "2"]), "selection", 1, "")[0]),
    ["2", "4"],
  );
  assert.throws(() => outputGroups(pages, new Set(), "selection", 1, ""));
});
test("interval and ranged split preserve order and remove duplicates within a group", () => {
  assert.deepEqual(outputGroups(pages, new Set(), "interval", 4, "").map(ids), [
    ["1", "2", "3", "4"],
    ["5", "6"],
  ]);
  assert.deepEqual(
    outputGroups(pages, new Set(), "ranges", 1, "5,1-2,1; 3-4").map(ids),
    [
      ["5", "1", "2"],
      ["3", "4"],
    ],
  );
  for (const bad of ["1;", "0", "2-1", "7", "1--2", "3..5"])
    assert.throws(() => outputGroups(pages, new Set(), "ranges", 1, bad));
  for (const bad of [-2, 0, 0.5, NaN, Infinity])
    assert.throws(() => outputGroups(pages, new Set(), "interval", bad, ""));
});
test("group drag, keyboard move to end, undo and redo preserve page identities", () => {
  const moved = moveBefore(pages, new Set(["3", "5"]), "1");
  assert.deepEqual(ids(moved), ["3", "5", "1", "2", "4", "6"]);
  assert.deepEqual(ids(moveBefore(pages, new Set(["1", "3"]))), [
    "2",
    "4",
    "5",
    "6",
    "1",
    "3",
  ]);
  assert.equal(moveBefore(pages, new Set(["2", "4"]), "4"), pages);
  let h = historyReducer(emptyHistory, { type: "replace", pages });
  h = historyReducer(h, { type: "replace", pages: moved });
  h = historyReducer(h, { type: "undo" });
  assert.equal(h.pages, pages);
  assert.equal(historyReducer(h, { type: "redo" }).pages, moved);
});
