import { copyFile, mkdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import path from "node:path";
const require = createRequire(import.meta.url);
const dist = path.dirname(require.resolve("onnxruntime-web/wasm"));
await mkdir("public/ai-runtime", { recursive: true });
for (const name of [
  "ort.wasm.min.mjs",
  "ort-wasm-simd-threaded.mjs",
  "ort-wasm-simd-threaded.wasm",
]) {
  await copyFile(path.join(dist, name), path.join("public/ai-runtime", name));
}
const model = await readFile("public/background-engine/u2netp.onnx");
if (
  createHash("sha256").update(model).digest("hex") !==
  "309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8"
)
  throw new Error("U²-NetP failed its model integrity check.");
