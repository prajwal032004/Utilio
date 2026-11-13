import * as ort from "/ai-runtime/ort.wasm.min.mjs";
ort.env.wasm.wasmPaths = new URL("/ai-runtime/", self.location.origin).href;
ort.env.wasm.numThreads = 1;
ort.env.logLevel = "error";
const edge = 320,
  area = edge * edge;
const means = [0.485, 0.456, 0.406],
  deviations = [0.229, 0.224, 0.225];
const fast = {
  paths: ["u2netp.onnx"],
  size: 4574861,
  hash: "309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8",
};
const detailed = {
  paths: [
    "https://huggingface.co/skillsafe-ai/u2net/resolve/b426819c997097f2c60486115ec304ecdafbe6ce/u2net.onnx",
  ],
  size: 175997641,
  hash: "8d10d2f3bb75ae3b6d527c77944fc5e7dcd94b29809d47a739a7a728a912b491",
};
const status = (label, progress = null) =>
  self.postMessage({ type: "status", label, progress });
async function modelBytes(model) {
  let cache;
  try {
    cache = await caches.open("utlio.ai.subject-model.v1");
  } catch {
    /* Storage can be unavailable in private browsing. */
  }
  const parts = [];
  let received = 0;
  for (const path of model.paths) {
    const url = new URL(path, import.meta.url).href;
    let response = await cache?.match(url);
    const cached = !!response;
    if (!response) {
      response = await fetch(url, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
    }
    if (!response.ok)
      throw new Error(
        "Model download failed. Reconnect to load the local processing assets.",
      );
    let bytes;
    if (!cached && response.body) {
      const reader = response.body.getReader(),
        target = new Uint8Array(model.size);
      let pos = 0;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (pos + value.length > model.size)
          throw new Error("Model download was larger than expected.");
        target.set(value, pos);
        pos += value.length;
        status(
          "Downloading subject model",
          Math.floor((pos / model.size) * 45),
        );
      }
      if (pos !== model.size)
        throw new Error("Model download was incomplete. Reconnect and retry.");
      bytes = target;
    } else bytes = new Uint8Array(await response.arrayBuffer());
    if (!cached && cache) {
      try {
        await cache.put(
          url,
          new Response(bytes, {
            headers: { "Content-Type": "application/octet-stream" },
          }),
        );
      } catch {
        /* Keep in memory when cache is full. */
      }
    }
    parts.push(bytes);
    received += bytes.length;
    status(
      "Loading subject model",
      Math.min(45, Math.round((received / model.size) * 45)),
    );
  }
  const bytes = parts.length === 1 ? parts[0] : new Uint8Array(received);
  if (parts.length > 1) {
    let pos = 0;
    for (const p of parts) {
      bytes.set(p, pos);
      pos += p.length;
    }
  }
  parts.length = 0;
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (n) => n.toString(16).padStart(2, "0"),
  ).join("");
  if (hash !== model.hash) {
    if (cache)
      await Promise.all(
        model.paths.map((p) => cache.delete(new URL(p, import.meta.url).href)),
      );
    throw new Error(
      "Model integrity check failed. Retry to load a clean copy.",
    );
  }
  return bytes;
}
let session;
self.onmessage = async ({ data }) => {
  if (data.type === "release") {
    await session?.release();
    session = undefined;
    self.postMessage({ type: "released" });
    self.close();
    return;
  }
  let tensor, result;
  try {
    if (!session) {
      const bytes = await modelBytes(data.tier === "detail" ? detailed : fast);
      status("Preparing local AI engine",50);
      session = await ort.InferenceSession.create(bytes, {
        executionProviders: ["wasm"],
        graphOptimizationLevel: "all",
        enableCpuMemArena: true,
      });
    }
    status("Finding the subject",65);
    const rgba = new Uint8ClampedArray(data.rgba);
    if (rgba.length !== area * 4)
      throw new Error("Input size did not match the subject model.");
    let max = 1;
    for (let i = 0; i < area; i++)
      max = Math.max(max, rgba[4 * i], rgba[4 * i + 1], rgba[4 * i + 2]);
    const floats = new Float32Array(area * 3);
    for (let c = 0; c < 3; c++)
      for (let i = 0; i < area; i++)
        floats[c * area + i] =
          (rgba[i * 4 + c] / max - means[c]) / deviations[c];
    tensor = new ort.Tensor("float32", floats, [1, 3, edge, edge]);
    const name = session.outputNames[0];
    result = await session.run({ [session.inputNames[0]]: tensor }, [name]);
    status('Refining the subject mask',92);
    const out = result[name].data;
    if (out.length !== area) throw new Error("Unexpected subject mask shape.");
    let low = Infinity,
      high = -Infinity;
    for (const v of out) {
      low = Math.min(low, v);
      high = Math.max(high, v);
    }
    if (!Number.isFinite(low) || !Number.isFinite(high) || high - low < 1e-6)
      throw new Error(
        "A distinct subject could not be identified in this image.",
      );
    const mask = Uint8ClampedArray.from(
      out,
      (v) => ((v - low) * 255) / (high - low),
    );
    self.postMessage({ type: "success", mask: mask.buffer }, [mask.buffer]);
  } catch (error) {
    self.postMessage({
      type: "error",
      message:
        error instanceof Error ? error.message : "Local AI inference failed.",
    });
  } finally {
    tensor?.dispose();
    if (result) Object.values(result).forEach((v) => v.dispose());
    if (!data.batch) {
      await session?.release();
      session = undefined;
    }
  }
};
