import { copyFile, mkdir } from "node:fs/promises";
import path from "node:path";
const out = "public/ocr-assets";
await mkdir(out, { recursive: true });
for (const name of ["worker.min.js", "worker.min.js.LICENSE.txt"])
  await copyFile(
    "node_modules/tesseract.js/dist/" + name,
    path.join(out, name),
  );
for (const name of [
  "tesseract-core-lstm.wasm.js",
  "tesseract-core-simd-lstm.wasm.js",
  "LICENSE",
])
  await copyFile(
    "node_modules/tesseract.js-core/" + name,
    path.join(out, name),
  );
for (const lang of ["eng", "hin", "kan", "mar"]) {
  const name = lang + ".traineddata.gz";
  await copyFile(
    "node_modules/@tesseract.js-data/" + lang + "/4.0.0_best_int/" + name,
    path.join(out, name),
  );
}
for (const [family, subset] of [
  ["noto-sans", "latin"],
  ["noto-sans-devanagari", "devanagari"],
  ["noto-sans-kannada", "kannada"],
]) {
  const name = family + "-" + subset + "-400-normal.woff";
  await copyFile(
    "node_modules/@fontsource/" + family + "/files/" + name,
    path.join(out, name),
  );
  await copyFile(
    "node_modules/@fontsource/" + family + "/LICENSE",
    path.join(out, family + "-LICENSE.txt"),
  );
}
await copyFile(
  "node_modules/pptxgenjs/dist/pptxgen.bundle.js",
  path.join(out, "pptxgen.bundle.js"),
);
await copyFile(
  "node_modules/pptxgenjs/LICENSE",
  path.join(out, "pptxgenjs-LICENSE.txt"),
);
