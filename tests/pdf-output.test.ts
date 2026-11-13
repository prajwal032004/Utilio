import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument, degrees } from "pdf-lib";
import { unzipSync } from "fflate";
import { buildOutput } from "../components/pdf-output";
import type { PageEntry } from "../components/pdf-model";
async function source(w: number, h: number, rotation: number) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([w, h]);
  page.setRotation(degrees(rotation));
  page.drawText("PDF workspace fixture");
  return new File([new Uint8Array(await doc.save())], "source.pdf", {
    type: "application/pdf",
  });
}
test("export preserves dimensions, per-copy rotation and crop, merge order, and split boundaries", async () => {
  const files = new Map([
    ["a", await source(400, 560, 90)],
    ["b", await source(612, 792, 0)],
  ]);
  const entries: PageEntry[] = [
    { id: "1", source: "b", index: 0, rotation: 0 },
    { id: "2", source: "a", index: 0, rotation: 90, crop: [10, 20, 350, 500] },
    { id: "3", source: "a", index: 0, rotation: 0 },
  ];
  const merged = await PDFDocument.load(
    await buildOutput([entries], files, () => {}),
  );
  assert.equal(merged.getPageCount(), 3);
  assert.deepEqual(
    merged.getPages().map((p) => p.getWidth()),
    [612, 400, 400],
  );
  assert.deepEqual(
    merged.getPages().map((p) => p.getRotation().angle),
    [0, 180, 90],
  );
  assert.deepEqual(merged.getPage(1).getCropBox(), {
    x: 10,
    y: 20,
    width: 350,
    height: 500,
  });
  const split = unzipSync(
    await buildOutput([entries.slice(0, 2), entries.slice(2)], files, () => {}),
  );
  assert.deepEqual(Object.keys(split), ["utlio-001.pdf", "utlio-002.pdf"]);
  assert.deepEqual(
    await Promise.all(
      Object.values(split).map(async (bytes) =>
        (await PDFDocument.load(bytes)).getPageCount(),
      ),
    ),
    [2, 1],
  );
});
