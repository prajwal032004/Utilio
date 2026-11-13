import { buildOutput } from "./pdf-output";
import type { PageEntry } from "./pdf-model";
self.onmessage = async ({
  data,
}: MessageEvent<{ groups: PageEntry[][]; files: Map<string, File> }>) => {
  try {
    const bytes = await buildOutput(data.groups, data.files, (done, total) =>
      self.postMessage({ done, total }),
    );
    self.postMessage({ bytes }, { transfer: [bytes.buffer] });
  } catch (error) {
    self.postMessage({
      error:
        error instanceof Error ? error.message : "Unable to generate the PDF.",
    });
  }
};
