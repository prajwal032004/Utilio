import fs from "node:fs/promises";
import crypto from "node:crypto";
import path from "node:path";
import sharp from "sharp";
for (const size of [192, 512])
  await sharp("public/favicon.svg")
    .resize(size, size)
    .png()
    .toFile("out/icon-" + size + ".png");
const html = await fs.readFile("out/index.html", "utf8");
const assets = [
  ...new Set(
    [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)].map(
      (m) => m[1],
    ),
  ),
];
const tag = crypto.createHash("sha256").update(html).digest("hex").slice(0, 14);
const files = [
  "/",
  "/favicon.svg",
  "/manifest.webmanifest",
  "/image-engine/wav.mjs",
  "/image-engine/wav-worker.mjs",
  "/image-engine/grade.mjs",
  "/image-engine/worker.mjs",
  "/image-engine/renderer.mjs",
  "/art/ribbon.svg",
  "/art/image.svg",
  "/art/pdf.svg",
  "/directory.json",
  ...assets,
];
await fs.writeFile(
  "out/sw.js",
  `const cache='utlio-${tag}',shell=${JSON.stringify(files)};self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(shell))));self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('utlio-')&&k!==cache).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==location.origin||u.search||!(/^\\/(?:_next\\/static\\/|pdf-assets\\/|pdf-reader-engine\\/|ocr-assets\\/|background-engine\\/|portrait-engine\\/|ai-models\\/|ai-runtime\\/|image-engine\\/|art\\/)/.test(u.pathname)||shell.includes(u.pathname)||r.mode==='navigate'))return;e.respondWith((async()=>{const c=await caches.open(cache);if(r.mode!=='navigate'){const hit=await c.match(r);if(hit)return hit}try{const res=await fetch(r);if(res.ok)await c.put(r,res.clone());return res}catch{return await c.match(r)||new Response('This page has not been saved for offline use.',{status:503,headers:{'Content-Type':'text/plain'}})}})())});`,
);
await import("./licenses.mjs");
const rows = JSON.parse(await fs.readFile("out/directory.json", "utf8"));
const sitemap = await fs.readFile("out/sitemap.xml", "utf8");
for (const row of rows) {
  await fs.access(path.join("out", "tools", row.slug, "index.html"));
  if (!sitemap.includes("/tools/" + row.slug + "/"))
    throw Error("Missing sitemap entry " + row.slug);
}
console.log(
  "Verified " + rows.length + " exported tool paths and sitemap entries.",
);
