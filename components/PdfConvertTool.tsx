"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Download,
  FileInput,
  FileOutput,
  FileUp,
  LoaderCircle,
  ScanText,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  pdfConvertTools,
  isImagePdfInput,
  isOcrTool,
} from "../lib/pdf-convert-tools";
import { downloadImage, imageBytes } from "../lib/image-processing";
import type { ConvertResult } from "../lib/pdf-convert-engine";
import "./pdf-convert.css";
const Reader = dynamic(() => import("./DocumentReader"), {
  ssr: false,
  loading: () => <p className="pc-status">Opening document preview…</p>,
});
const types: Record<string, string> = {
  jpg: ".jpg,.jpeg",
  png: ".png",
  webp: ".webp",
  tiff: ".tif,.tiff",
  bmp: ".bmp",
  heic: ".heic,.heif",
  word: ".docx",
  excel: ".xlsx",
  powerpoint: ".pptx",
  html: ".htm,.html",
  txt: ".txt",
  csv: ".csv",
  markdown: ".md,.markdown",
  epub: ".epub",
  svg: ".svg",
};
const languages: Record<string, string> = {
  eng: "English",
  "hin+eng": "Hindi + English",
  "kan+eng": "Kannada + English",
  "mar+eng": "Marathi + English",
  "eng+hin+kan+mar": "All four languages",
};
function RasterPreview({ blob }: { blob: Blob }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  return url ? (
    <img className="pc-image" src={url} alt="First converted page" />
  ) : null;
}
export default function PdfConvertTool({ slug }: { slug: string }) {
  const def = pdfConvertTools.find((t) => t.slug === slug),
    ocr = isOcrTool(slug),
    images = isImagePdfInput(slug),
    inputPDF =
      slug.startsWith("pdf-to-") ||
      ["ocr-pdf", "scanned-pdf-to-searchable-pdf"].includes(slug),
    inType = slug.replace(/-to-pdf$/, "");
  const [files, setFiles] = useState<File[]>([]),
    [result, setResult] = useState<ConvertResult | null>(null),
    [pdf, setPdf] = useState<File | null>(null);
  const [text, setText] = useState(""),
    [range, setRange] = useState(""),
    [dpi, setDpi] = useState(ocr ? 200 : 144),
    [quality, setQuality] = useState(90);
  const [lang, setLang] = useState(
    slug.startsWith("hindi")
      ? "hin+eng"
      : slug.startsWith("kannada")
        ? "kan+eng"
        : slug.startsWith("marathi")
          ? "mar+eng"
          : slug.startsWith("multi-")
            ? "eng+hin+kan+mar"
            : "eng",
  );
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(""),
    [tab, setTab] = useState<"input" | "result">("input"),
    [drag, setDrag] = useState(false);
  const active = useRef<AbortController | null>(null),
    input = useRef<HTMLInputElement>(null);
  useEffect(
    () => () => {
      active.current?.abort();
    },
    [],
  );
  function reset() {
    active.current?.abort();
    active.current = null;
    setResult(null);
    setPdf(null);
    setText("");
    setBusy("");
    setError("");
    setTab("input");
  }
  const accept = inputPDF
    ? ".pdf"
    : ocr
      ? slug.includes("jpg")
        ? ".jpg,.jpeg"
        : slug.includes("png")
          ? ".png"
          : slug.includes("tiff")
            ? ".tiff,.tif"
            : ".pdf,.png,.jpg,.jpeg,.webp,.tiff,.tif,.bmp"
      : types[inType] || ".pdf";
  function choose(newFiles: File[]) {
    if (!newFiles.length) return;
    const exts = accept.split(",");
    const bad = newFiles.find(
      (f) => !exts.some((e) => f.name.toLowerCase().endsWith(e)),
    );
    if (bad) {
      setError("Choose a supported " + accept + " file.");
      return;
    }
    reset();
    setFiles((current) => (images ? [...current, ...newFiles] : [newFiles[0]]));
  }
  async function run() {
    if (!files.length || busy) return;
    const a = new AbortController();
    active.current = a;
    setError("");
    setBusy("Starting local conversion…");
    setResult(null);
    setPdf(null);
    setText("");
    try {
      const { convertPDFTool } = await import("../lib/pdf-convert-engine");
      const next = await convertPDFTool(
        slug,
        files,
        { range, dpi, quality, lang },
        a.signal,
        (s) => {
          if (!a.signal.aborted) setBusy(s);
        },
      );
      a.signal.throwIfAborted();
      setResult(next);
      setText(next.text || "");
      if (next.blob.type === "application/pdf")
        setPdf(new File([next.blob], next.name, { type: "application/pdf" }));
      setTab("result");
    } catch (e) {
      if (!a.signal.aborted)
        setError(
          e instanceof Error ? e.message : "Could not complete conversion.",
        );
    } finally {
      if (active.current === a) {
        active.current = null;
        setBusy("");
      }
    }
  }
  function save() {
    if (result)
      downloadImage(
        result.editable
          ? new Blob([text], { type: result.blob.type })
          : result.blob,
        result.name,
      );
  }
  const first = files[0],
    isPdfFile = first?.name.toLowerCase().endsWith(".pdf"),
    rasterFormat = [
      "pdf-to-jpg",
      "pdf-to-png",
      "pdf-to-webp",
      "pdf-to-tiff",
      "pdf-to-powerpoint",
      "pdf-to-svg",
    ].includes(slug);
  const limit =
    ["word", "excel", "powerpoint", "html", "epub"].includes(inType) &&
    slug.endsWith("-to-pdf")
      ? "Text is reflowed into a new layout. Charts, images, formulas and original styling are omitted."
      : slug === "pdf-to-word"
        ? "DOCX uses reflowed selectable text. Complex layouts and images are omitted."
        : ["pdf-to-excel", "pdf-to-csv", "table-ocr"].includes(slug)
          ? "Rows and cells are inferred from word positions. Review table columns before use."
          : slug === "pdf-to-svg"
            ? "Each SVG contains a rendered PNG page."
            : slug === "pdf-to-powerpoint"
              ? "Each slide contains a rendered page image."
              : ocr
                ? "OCR reads printed text. Review names, numbers and recognition accuracy before exporting."
                : "";
  if (!def) return null;
  return (
    <section className="pc-tool" aria-label={def.name + " workspace"}>
      <header>
        <div>
          {ocr ? <ScanText size={19} /> : <FileOutput size={19} />}
          <strong>{ocr ? "OCR workspace" : "Conversion workspace"}</strong>
        </div>
        <small>
          <ShieldCheck size={15} />
          On-device
        </small>
      </header>
      <input
        hidden
        ref={input}
        type="file"
        aria-label="Choose conversion files"
        accept={accept}
        multiple={images}
        onChange={(e) => {
          choose(Array.from(e.target.files || []));
          e.target.value = "";
        }}
      />
      <div
        className={"pc-drop" + (drag ? " pc-over" : "")}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          choose(Array.from(e.dataTransfer.files));
        }}
      >
        <FileUp size={26} />
        <div>
          <strong>
            {files.length
              ? files.length +
                " file" +
                (files.length === 1 ? "" : "s") +
                " selected"
              : "Drop " + (images ? "images" : "a file") + " here"}
          </strong>
          <small>{accept.replaceAll(",", " · ")}</small>
        </div>
        <button type="button" onClick={() => input.current?.click()}>
          {files.length
            ? images
              ? "Add images"
              : "Change file"
            : "Choose " + (images ? "images" : "file")}
        </button>
      </div>
      {files.length > 0 && (
        <>
          <ul className="pc-files">
            {files.map((f, i) => (
              <li key={i}>
                <div>
                  <strong>{f.name}</strong>
                  <small>{imageBytes(f.size)}</small>
                </div>
                {images &&
                  files.length > 1 &&
                  [
                    [-1, "Move up"],
                    [1, "Move down"],
                  ].map(([offset, title]) => (
                    <button
                      type="button"
                      key={title}
                      aria-label={title + " " + f.name}
                      disabled={
                        i + Number(offset) < 0 ||
                        i + Number(offset) >= files.length
                      }
                      onClick={() => {
                        reset();
                        setFiles((list) => {
                          const copy = [...list];
                          copy.splice(
                            i + Number(offset),
                            0,
                            copy.splice(i, 1)[0],
                          );
                          return copy;
                        });
                      }}
                    >
                      {offset === -1 ? (
                        <ArrowUp size={14} />
                      ) : (
                        <ArrowDown size={14} />
                      )}
                    </button>
                  ))}
                <button
                  type="button"
                  aria-label={"Remove " + f.name}
                  onClick={() => {
                    reset();
                    setFiles((v) => v.filter((_, idx) => i !== idx));
                  }}
                >
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
          <div className="pc-settings">
            {isPdfFile && (
              <label>
                Pages
                <input
                  aria-label="Page range"
                  value={range}
                  placeholder="All pages, or 1, 3–5"
                  onChange={(e) => {
                    reset();
                    setRange(e.target.value);
                  }}
                />
              </label>
            )}
            {(rasterFormat || (ocr && isPdfFile)) && (
              <label>
                Resolution
                <select
                  aria-label="Render resolution"
                  value={dpi}
                  onChange={(e) => {
                    reset();
                    setDpi(+e.target.value);
                  }}
                >
                  {[72, 96, 144, 200, 300].map((n) => (
                    <option key={n} value={n}>
                      {n} DPI
                    </option>
                  ))}
                </select>
              </label>
            )}
            {["pdf-to-jpg", "pdf-to-webp", "pdf-to-powerpoint"].includes(
              slug,
            ) && (
              <label>
                Quality · {quality}%
                <input
                  aria-label="Image quality"
                  type="range"
                  min="10"
                  max="100"
                  value={quality}
                  onChange={(e) => {
                    reset();
                    setQuality(+e.target.value);
                  }}
                />
              </label>
            )}
            {ocr && (
              <label>
                Recognition language
                <select
                  aria-label="Recognition language"
                  value={lang}
                  onChange={(e) => {
                    reset();
                    setLang(e.target.value);
                  }}
                >
                  {Object.entries(languages).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button
              className="pc-primary"
              type="button"
              disabled={!!busy}
              onClick={() => void run()}
            >
              {ocr ? <ScanText size={16} /> : <FileOutput size={16} />}{" "}
              {ocr
                ? "Recognize text"
                : "Convert file" + (files.length > 1 ? "s" : "")}
            </button>
          </div>
          {limit && <p className="pc-note">{limit}</p>}
        </>
      )}
      {busy && (
        <div className="pc-status" role="status">
          <LoaderCircle size={16} />
          {busy}
          <button
            type="button"
            onClick={() => {
              active.current?.abort();
              active.current = null;
              setBusy("");
            }}
          >
            Cancel
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="pc-error">
          {error}
        </p>
      )}
      {first && (
        <div className="pc-preview">
          <div className="pc-tabs">
            <button
              type="button"
              aria-pressed={tab === "input"}
              onClick={() => setTab("input")}
            >
              <FileInput size={15} />
              Input
            </button>
            <button
              type="button"
              disabled={!result}
              aria-pressed={tab === "result"}
              onClick={() => setTab("result")}
            >
              <FileOutput size={15} />
              Result
            </button>
          </div>
          {tab === "input" ? (
            isPdfFile ? (
              <Reader file={first} />
            ) : first.type.startsWith("image/") &&
              !/tif|heic/.test(first.type) ? (
              <RasterPreview blob={first} />
            ) : (
              <p className="pc-note">
                {first.name} · {imageBytes(first.size)}
              </p>
            )
          ) : (
            result && (
              <>
                <div className="pc-output">
                  <div>
                    <strong>{result.name}</strong>
                    <small>
                      {imageBytes(result.blob.size)}
                      {result.pages
                        ? " · " +
                          result.pages +
                          " page" +
                          (result.pages === 1 ? "" : "s")
                        : ""}
                    </small>
                  </div>
                  <button className="pc-primary" type="button" onClick={save}>
                    <Download size={16} />
                    Download result
                  </button>
                </div>
                {pdf ? (
                  <Reader file={pdf} />
                ) : result.preview ? (
                  <RasterPreview blob={result.preview} />
                ) : null}
                {result.text !== undefined && (
                  <label className="pc-text">
                    {result.editable ? "Review and edit text" : "Text preview"}
                    <textarea
                      aria-label="Converted text"
                      readOnly={!result.editable}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      rows={8}
                    />
                  </label>
                )}
              </>
            )
          )}
        </div>
      )}
    </section>
  );
}
