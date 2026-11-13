import { cp, mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
const require = createRequire(import.meta.url);
const root = path.dirname(require.resolve("pdfjs-dist/package.json"));
const destination = path.resolve("public/pdf-assets");
await mkdir(destination, { recursive: true });
for (const item of [
  "build/pdf.worker.min.mjs",
  "cmaps",
  "standard_fonts",
  "wasm",
  "iccs",
  "LICENSE",
]) {
  await cp(path.join(root, item), path.join(destination, path.basename(item)), {
    recursive: true,
  });
}
