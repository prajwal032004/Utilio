import { unzipSync, strFromU8, zipSync, strToU8 } from "fflate";
export type TextPage = { number: number; rows: string[][] };
export const pageText = (p: TextPage) =>
  p.rows.map((r) => r.join("\t")).join("\n");
export const esc = (s: string) =>
  s.replace(
    /[<>&"']/g,
    (c) =>
      ({
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        '"': "&quot;",
        "'": "&apos;",
      })[c]!,
  );
export function csv(rows: string[][]) {
  return rows
    .map((row) =>
      row
        .map(
          (s) =>
            '"' + (/^[=+@-]/.test(s) ? "'" : "") + s.replace(/"/g, '""') + '"',
        )
        .join(","),
    )
    .join("\r\n");
}
export function parseCSV(s: string) {
  const rows: string[][] = [];
  let row: string[] = [],
    field = "",
    quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"') {
      if (quoted && s[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === "," || c === "\r" || c === "\n")) {
      row.push(field);
      field = "";
      if (c !== ",") {
        if (c === "\r" && s[i + 1] === "\n") i++;
        rows.push(row);
        row = [];
      }
    } else field += c;
  }
  if (quoted) throw new Error("Unclosed quotation mark in CSV.");
  if (field || row.length) rows.push([...row, field]);
  return rows;
}
export function textRows(
  items: { str: string; transform: number[]; width: number; height: number }[],
) {
  const lines: {
    y: number;
    h: number;
    parts: { x: number; end: number; text: string }[];
  }[] = [];
  for (const i of [...items].sort(
    (a, b) =>
      b.transform[5] - a.transform[5] || a.transform[4] - b.transform[4],
  )) {
    if (!i.str.trim()) continue;
    const y = i.transform[5],
      h = Math.abs(i.height) || 12;
    let line = lines[lines.length - 1];
    if (!line || Math.abs(line.y - y) > Math.min(h, line.h) * 0.42) {
      line = { y, h, parts: [] };
      lines.push(line);
    }
    line.parts.push({
      x: i.transform[4],
      end: i.transform[4] + i.width,
      text: i.str,
    });
  }
  return lines.map((line) => {
    const cells: string[] = [];
    let right = -Infinity;
    for (const p of line.parts.sort((a, b) => a.x - b.x)) {
      if (!cells.length || p.x - right > Math.max(6, line.h * 0.7))
        cells.push(p.text.trim());
      else
        cells[cells.length - 1] +=
          (p.x - right > line.h * 0.08 ? " " : "") + p.text.trim();
      right = p.end;
    }
    return cells;
  });
}
const xml = (s: string) => {
  const d = new DOMParser().parseFromString(s, "application/xml");
  if (d.getElementsByTagName("parsererror").length)
    throw new Error("A document XML part could not be parsed.");
  return d;
};
const tags = (n: Document | Element, tag: string) =>
  Array.from(n.getElementsByTagNameNS("*", tag));
function safeZip(bytes: Uint8Array) {
  let size = 0,
    count = 0;
  return unzipSync(bytes, {
    filter: (f) => {
      if (++count > 12000)
        throw new Error("This archive contains too many parts.");
      if (!/\.(xml|opf|html|xhtml|rels)$/i.test(f.name)) return false;
      size += f.originalSize;
      if (size > 40 * 1048576)
        throw new Error("Expanded document text exceeds 40 MB.");
      return true;
    },
  });
}
const pathTo = (base: string, relative: string) => {
  const url = new URL(relative, "https://local.invalid/" + base);
  if (url.origin !== "https://local.invalid")
    throw new Error("External archive document references are unsupported.");
  return decodeURIComponent(url.pathname).slice(1);
};
function markupText(source: string) {
  const raw = source
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(
      /<(script|style|head|iframe|object)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
      "",
    )
    .replace(/<\s*br\s*\/?>|<\/(?:p|div|li|tr|h[1-6]|section|article)>/gi, "\n")
    .replace(/<[^>]*>/g, "");
  return raw
    .replace(
      /&(#x[0-9a-f]+|#\d+|amp|lt|gt|nbsp|quot|apos);/gi,
      (_, v: string) => {
        if (v[0] === "#") {
          const n =
            v[1].toLowerCase() === "x"
              ? parseInt(v.slice(2), 16)
              : Number(v.slice(1));
          return n <= 0x10ffff ? String.fromCodePoint(n) : "";
        }
        return (
          (
            {
              amp: "&",
              lt: "<",
              gt: ">",
              nbsp: " ",
              quot: '"',
              apos: "'",
            } as Record<string, string>
          )[v.toLowerCase()] || ""
        );
      },
    )
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n");
}
export async function importText(file: File, type: string): Promise<string[]> {
  if (file.size > 64 * 1048576)
    throw new Error("Please choose a document smaller than 64 MB.");
  if (["txt", "markdown", "csv", "html"].includes(type)) {
    const text = await file.text();
    if (text.includes("\0")) throw new Error("Expected a UTF-8 text file.");
    if (type === "html") return [markupText(text)];
    if (type === "csv")
      return [
        parseCSV(text)
          .map((r) => r.join("    |    "))
          .join("\n"),
      ];
    if (type === "markdown")
      return [
        text
          .replace(/^#{1,6}\s+/gm, "")
          .replace(/\*\*(.+?)\*\*/g, "$1")
          .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)"),
      ];
    return [text];
  }
  const archive = safeZip(new Uint8Array(await file.arrayBuffer()));
  const part = (name: string) => {
    const b = archive[name];
    if (!b) throw new Error("Missing expected document part: " + name);
    return strFromU8(b);
  };
  const read = (name: string) => xml(part(name));
  if (type === "word") {
    return [
      tags(read("word/document.xml"), "p")
        .map((p) =>
          tags(p, "t")
            .map((t) => t.textContent)
            .join(""),
        )
        .join("\n"),
    ];
  }
  if (type === "powerpoint") {
    const pres = read("ppt/presentation.xml"),
      rel = read("ppt/_rels/presentation.xml.rels"),
      map = new Map(
        tags(rel, "Relationship").map((r) => [
          r.getAttribute("Id"),
          r.getAttribute("Target")!,
        ]),
      );
    return tags(pres, "sldId").map((p) => {
      const name = map.get(p.getAttribute("r:id"));
      if (!name) throw new Error("Slide relationship is missing.");
      return tags(read(pathTo("ppt/presentation.xml", name)), "p")
        .map((p) =>
          tags(p, "t")
            .map((t) => t.textContent)
            .join(""),
        )
        .join("\n");
    });
  }
  if (type === "excel") {
    const wb = read("xl/workbook.xml"),
      rels = read("xl/_rels/workbook.xml.rels"),
      map = new Map(
        tags(rels, "Relationship").map((r) => [
          r.getAttribute("Id"),
          r.getAttribute("Target")!,
        ]),
      );
    const shared = archive["xl/sharedStrings.xml"]
      ? tags(read("xl/sharedStrings.xml"), "si").map((i) =>
          tags(i, "t")
            .map((t) => t.textContent)
            .join(""),
        )
      : [];
    return tags(wb, "sheet").map((sheet) => {
      const key = map.get(sheet.getAttribute("r:id"));
      if (!key) throw new Error("Worksheet relationship missing.");
      return (
        sheet.getAttribute("name") +
        "\n" +
        tags(read(pathTo("xl/workbook.xml", key)), "row")
          .map((r) => {
            const cells: string[] = [];
            for (const cell of tags(r, "c")) {
              const v = tags(cell, "v")[0]?.textContent || "",
                t = cell.getAttribute("t"),
                column =
                  (cell.getAttribute("r") || "A").match(/^[A-Z]+/)?.[0] || "A";
              let i = 0;
              for (const c of column) i = i * 26 + c.charCodeAt(0) - 64;
              if (i > 512)
                throw new Error(
                  "Worksheet exceeds the 512-column layout limit.",
                );
              cells[i - 1] =
                t === "s"
                  ? shared[+v] || ""
                  : t === "inlineStr"
                    ? tags(cell, "t")
                        .map((n) => n.textContent)
                        .join("")
                    : v;
            }
            return Array.from(cells, (s) => s || "").join("    |    ");
          })
          .join("\n")
      );
    });
  }
  if (type === "epub") {
    const path = tags(
      read("META-INF/container.xml"),
      "rootfile",
    )[0]?.getAttribute("full-path");
    if (!path) throw new Error("Missing ebook package path.");
    const opf = read(path),
      map = new Map(
        tags(opf, "item").map((i) => [
          i.getAttribute("id"),
          i.getAttribute("href")!,
        ]),
      );
    return tags(opf, "itemref").map((i) => {
      const href = map.get(i.getAttribute("idref"));
      return href ? markupText(part(pathTo(path, href))) : "";
    });
  }
  throw new Error("Unsupported document input.");
}
export function ebook(pages: TextPage[], name: string) {
  const data: Record<string, Uint8Array> = {
    mimetype: strToU8("application/epub+zip"),
  };
  const add = (path: string, s: string) => {
    data[path] = strToU8(s);
  };
  add(
    "META-INF/container.xml",
    '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>',
  );
  const id = crypto.randomUUID(),
    now = new Date().toISOString().replace(/\.\d+Z/, "Z");
  add(
    "book.opf",
    '<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">urn:uuid:' +
      id +
      "</dc:identifier><dc:title>" +
      esc(name) +
      '</dc:title><dc:language>und</dc:language><meta property="dcterms:modified">' +
      now +
      '</meta></metadata><manifest><item id="nav" href="nav.xhtml" properties="nav" media-type="application/xhtml+xml"/>' +
      pages
        .map(
          (p) =>
            '<item id="p' +
            p.number +
            '" href="p' +
            p.number +
            '.xhtml" media-type="application/xhtml+xml"/>',
        )
        .join("") +
      "</manifest><spine>" +
      pages.map((p) => '<itemref idref="p' + p.number + '"/>').join("") +
      "</spine></package>",
  );
  add(
    "nav.xhtml",
    '<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Contents</title></head><body><nav epub:type="toc"><h1>Contents</h1><ol>' +
      pages
        .map(
          (p) =>
            '<li><a href="p' +
            p.number +
            '.xhtml">Page ' +
            p.number +
            "</a></li>",
        )
        .join("") +
      "</ol></nav></body></html>",
  );
  for (const p of pages)
    add(
      "p" + p.number + ".xhtml",
      '<html xmlns="http://www.w3.org/1999/xhtml"><head><title>Page ' +
        p.number +
        "</title></head><body>" +
        p.rows.map((r) => "<p>" + esc(r.join(" ")) + "</p>").join("") +
        "</body></html>",
    );
  return zipSync(data, { level: 0 });
}
