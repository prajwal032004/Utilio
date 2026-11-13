import { renderFile } from './renderer.mjs';
self.onmessage = async ({ data }) => {
  try { self.postMessage({ result: await renderFile(data.file, data.options) }); }
  catch (error) { self.postMessage({ error: error instanceof Error ? error.message : 'Image processing failed.' }); }
};
