import { runUtility } from "../lib/catalog";

self.onmessage = (event: MessageEvent<{ slug: string; values: string[] }>) => {
  try {
    self.postMessage({
      output: runUtility(event.data.slug, event.data.values),
    });
  } catch (cause) {
    self.postMessage({
      error:
        cause instanceof Error
          ? cause.message
          : "Check the input and try again.",
    });
  }
};
