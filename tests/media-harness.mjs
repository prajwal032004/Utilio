import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
const root = fileURLToPath(new URL("../", import.meta.url));
const built = await build({
  bundle: true,
  write: false,
  outdir: "scratch",
  jsx: "automatic",
  stdin: {
    resolveDir: root,
    contents:
      "import React from 'react';import {createRoot} from 'react-dom/client';import ImageEditor from './components/ImageEditor';import MediaEditor from './components/MediaEditor';const tool=location.pathname.split('/').filter(Boolean)[0];createRoot(document.getElementById('root')).render(tool==='image-studio'?<ImageEditor/>:<MediaEditor tool={tool}/>);",
    loader: "tsx",
  },
});
const server = createServer(async (req, res) => {
  if (["/image-studio", "/trim-audio", "/video-frame"].includes(req.url.replace(/\/$/,""))) {
    res.setHeader("Content-Type", "text/html");
    res.end(
      '<html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><title>UTLIO media editor integration tests</title><link rel="stylesheet" href="/test.css"><main id="root"></main><script src="/test.js"></script></html>',
    );
  } else if (["/test.js", "/test.css"].includes(req.url)) {
    const ext = req.url.split(".").pop();
    res.setHeader(
      "Content-Type",
      ext === "js" ? "text/javascript" : "text/css",
    );
    res.end(built.outputFiles.find((f) => f.path.endsWith(ext)).text);
  } else if (
    [
      "/image-engine/worker.mjs",
      "/image-engine/renderer.mjs",
      "/image-engine/grade.mjs",
      "/image-engine/wav-worker.mjs",
      "/image-engine/wav.mjs",
    ].includes(req.url)
  ) {
    res.setHeader("Content-Type", "text/javascript");
    res.end(await readFile(root + "public" + req.url));
  } else {
    res.statusCode = 404;
    res.end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = "http://127.0.0.1:" + server.address().port;
process.env.UTLIO_IMAGE_TEST_URL = origin + "/image-studio";
process.env.UTLIO_MEDIA_TEST_BASE = origin;
try {
  await import("./image-workspace.mjs");
  await import("./media-workspace.mjs");
} finally {
  server.close();
}
