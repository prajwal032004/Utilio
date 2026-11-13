import { PDFDocument, degrees } from "pdf-lib";
import { zipSync } from "fflate";
import type { PageEntry } from "./pdf-model";
export async function buildOutput(
  groups: PageEntry[][],
  files: Map<string, File>,
  progress: (done: number, total: number) => void,
) {
  const docs = new Map<string, PDFDocument>();
  const total = groups.reduce((sum, group) => sum + group.length, 0);
  let done = 0;
  const outputs: Record<string, Uint8Array> = {};
  for (let g = 0; g < groups.length; g++) {
    const output = await PDFDocument.create();
    output.setProducer("UTLIO PDF Workspace");
    for (const entry of groups[g]) {
      let source = docs.get(entry.source);
      if (!source) {
        const file = files.get(entry.source);
        if (!file)
          throw new Error("The source PDF is unavailable. Add the file again.");
        source = await PDFDocument.load(await file.arrayBuffer());
        docs.set(entry.source, source);
      }
    }
    // Copy pages per source in one operation so their shared resources are copied once.
    const copied = new Map<string, import("pdf-lib").PDFPage>();
    for (const sourceId of new Set(groups[g].map((p) => p.source))) {
      const entries = groups[g].filter((p) => p.source === sourceId);
      const imported = await output.copyPages(
        docs.get(sourceId)!,
        entries.map((p) => p.index),
      );
      entries.forEach((entry, i) => copied.set(entry.id, imported[i]));
    }
    for (const entry of groups[g]) {
      const page = copied.get(entry.id)!;
      page.setRotation(
        degrees((page.getRotation().angle + entry.rotation + 360) % 360),
      );
      if (entry.crop) page.setCropBox(...entry.crop);
      output.addPage(page);
      done++;
      if (done === total || done % 20 === 0) progress(done, total);
    }
    outputs["utlio-" + String(g + 1).padStart(3, "0") + ".pdf"] =
      await output.save();
  }
  return groups.length === 1
    ? Object.values(outputs)[0]
    : zipSync(outputs, { level: 0 });
}
