import { frame, maskCanvas, modelEdge } from "./background-composite";

function request<T>(
  worker: Worker,
  payload: Record<string, unknown>,
  transfers: Transferable[],
  signal: AbortSignal,
  onStatus: (phase: string) => void,
): Promise<T> {
  signal.throwIfAborted();
  return new Promise<T>((resolve, reject) => {
    const cleanup = () => {
      worker.removeEventListener("message", message);
      worker.removeEventListener("error", failure);
      signal.removeEventListener("abort", abort);
    };
    const abort = () => {
      cleanup();
      reject(new DOMException("Export canceled", "AbortError"));
    };
    const failure = () => {
      cleanup();
      reject(
        new Error("The local model worker could not complete this image."),
      );
    };
    const message = (e: MessageEvent) => {
      const data = e.data;
      if (data.type === "status") {
        onStatus(data.label);
        return;
      }
      cleanup();
      if (data.type === "error") {
        reject(new Error(data.message));
        return;
      }
      resolve(data as T);
    };
    worker.addEventListener("message", message);
    worker.addEventListener("error", failure);
    signal.addEventListener("abort", abort, { once: true });
    worker.postMessage(payload, transfers);
  });
}
export async function batchCutouts(
  files: File[],
  signal: AbortSignal,
  onStatus: (message: string) => void,
) {
  if (!files.length || files.length > 100)
    throw new Error("Select between 1 and 100 images per batch.");
  signal.throwIfAborted();
  const { Zip, ZipPassThrough } = await import("fflate");
  const chunks: ArrayBuffer[] = [];
  let archiveError: Error | undefined,
    totalBytes = 0;
  const zip = new Zip((error, data) => {
    if (error) {
      archiveError = error;
      return;
    }
    chunks.push(new Uint8Array(data).buffer);
  });
  const worker = new Worker("/background-engine/segment-worker.mjs", {
    type: "module",
  });
  const stop = () => worker.terminate();
  signal.addEventListener("abort", stop, { once: true });
  try {
    for (const [index, file] of files.entries()) {
      signal.throwIfAborted();
      const label = (phase: string) =>
        onStatus(
          index + 1 + " of " + files.length + " · " + file.name + " · " + phase,
        );
      label("Opening image");
      const url = URL.createObjectURL(file),
        image = new Image();
      image.src = url;
      let output: HTMLCanvasElement | undefined,
        mask: HTMLCanvasElement | undefined,
        small: HTMLCanvasElement | undefined;
      try {
        await image.decode();
        signal.throwIfAborted();
        if (image.naturalWidth * image.naturalHeight > 48_000_000)
          throw new Error("Image exceeds 48 megapixels.");
        small = frame(modelEdge, modelEdge);
        const ctx = small.getContext("2d", { willReadFrequently: true })!;
        ctx.imageSmoothingQuality = "high";
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, modelEdge, modelEdge);
        ctx.drawImage(image, 0, 0, modelEdge, modelEdge);
        const rgba = ctx.getImageData(0, 0, modelEdge, modelEdge).data.buffer;
        const result = await request<{ mask: ArrayBuffer }>(
          worker,
          { batch: true, tier: "fast", rgba },
          [rgba],
          signal,
          label,
        );
        signal.throwIfAborted();
        label("Encoding PNG");
        mask = maskCanvas(new Uint8ClampedArray(result.mask));
        output = frame(image.naturalWidth, image.naturalHeight);
        const oc = output.getContext("2d")!;
        oc.imageSmoothingQuality = "high";
        oc.drawImage(image, 0, 0);
        oc.globalCompositeOperation = "destination-in";
        oc.drawImage(mask, 0, 0, output.width, output.height);
        const blob = await new Promise<Blob>((resolve, reject) =>
          output!.toBlob(
            (b) => (b ? resolve(b) : reject(new Error("PNG encoding failed."))),
            "image/png",
          ),
        );
        signal.throwIfAborted();
        totalBytes += blob.size;
        if (totalBytes > 256 * 1024 * 1024)
          throw new Error("ZIP exceeds 256 MiB. Select fewer images.");
        const basename =
          file.name
            .replace(/\.[^.]+$/, "")
            .replace(/[<>:"/\\|?*\x00-\x1f]/g, "-") || "image";
        const part = new ZipPassThrough(
          String(index + 1).padStart(3, "0") + "-" + basename + "-cutout.png",
        );
        zip.add(part);
        part.push(new Uint8Array(await blob.arrayBuffer()), true);
        if (archiveError) throw archiveError;
      } catch (e) {
        signal.throwIfAborted();
        throw new Error(
          file.name +
            " — " +
            (e instanceof Error ? e.message : "Could not process the image."),
        );
      } finally {
        image.removeAttribute("src");
        URL.revokeObjectURL(url);
        for (const c of [small, output, mask]) if (c) c.width = c.height = 1;
      }
    }
    await request(worker, { type: "release" }, [], signal, () => {});
    signal.throwIfAborted();
    zip.end();
    if (archiveError) throw archiveError;
    return new Blob(chunks, { type: "application/zip" });
  } finally {
    signal.removeEventListener("abort", stop);
    worker.terminate();
    zip.terminate();
  }
}
