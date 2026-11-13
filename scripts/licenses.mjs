import fs from "node:fs/promises";
import path from "node:path";
const lock = JSON.parse(await fs.readFile("package-lock.json", "utf8")),
  notices = [];
for (const [dir, pkg] of Object.entries(lock.packages)) {
  if (!dir || pkg.dev) continue;
  let files;
  try {
    files = await fs.readdir(dir);
  } catch {
    continue;
  }
  const name = dir.split("node_modules/").at(-1);
  const lines = [
    name + " " + pkg.version + " (" + (pkg.license || "see package") + ")",
  ];
  for (const f of files.filter((f) =>
    /^(licen[sc]e|copying|notice)(\.|$)/i.test(f),
  )) {
    try {
      lines.push(await fs.readFile(path.join(dir, f), "utf8"));
    } catch {}
  }
  notices.push(lines.join("\n"));
}
await fs.writeFile(
  "out/third-party-notices.txt",
  notices.join("\n\n────────────────────────────────────────\n\n"),
);
