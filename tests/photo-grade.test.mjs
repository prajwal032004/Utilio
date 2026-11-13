import { test } from "node:test";
import assert from "node:assert/strict";
import { gradePixels } from "../public/image-engine/grade.mjs";
const pixels = () => ({
  width: 3,
  height: 2,
  data: new Uint8ClampedArray([
    30, 75, 125, 255, 95, 85, 70, 150, 210, 232, 15, 70, 81, 55, 185, 30, 40,
    18, 250, 0, 190, 180, 175, 192,
  ]),
});
test("Neutral colour settings preserve RGB and alpha", () => {
  const img = pixels();
  assert.deepEqual(gradePixels(img).data, pixels().data);
});
test("All looks change colour, preserve alpha, and switch off at zero strength", () => {
  for (const look of [
    "Silver",
    "Instant film",
    "Cinema",
    "Warm portrait",
    "Cool chrome",
    "Sepia",
    "Duotone",
    "Solarize",
    "Poster",
    "Pencil sketch",
    "Pixel mosaic",
    "Chromatic shift",
  ]) {
    const original = pixels(),
      out = gradePixels(pixels(), { look });
    assert.notDeepEqual(out.data, original.data, look);
    assert.deepEqual(
      out.data.filter((_, i) => i % 4 === 3),
      original.data.filter((_, i) => i % 4 === 3),
    );
    assert.deepEqual(
      gradePixels(pixels(), { look, strength: 0 }).data,
      original.data,
    );
  }
});
test("Exposure and monochrome have known linear results", () => {
  const out = gradePixels(pixels(), { exposure: 1 });
  assert.deepEqual([...out.data.slice(0, 4)], [60, 150, 250, 255]);
  const mono = gradePixels(pixels(), { saturation: -100 });
  assert.equal(mono.data[0], mono.data[1]);
  assert.equal(mono.data[0], mono.data[2]);
});
