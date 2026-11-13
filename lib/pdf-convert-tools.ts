const outbound = [
  ["jpg", "JPG", "Render selected pages as JPEG images."],
  ["png", "PNG", "Render selected pages as lossless PNG images."],
  ["webp", "WebP", "Convert selected pages into compressed WebP images."],
  ["tiff", "TIFF", "Export lossless raster TIFF pages."],
  ["text", "Text", "Extract selectable text in approximate reading order."],
  ["html", "HTML", "Export text as a structured HTML reading copy."],
  ["word", "Word", "Create an editable DOCX with reflowed page text."],
  [
    "excel",
    "Excel",
    "Build an XLSX workbook with spatially grouped text rows.",
  ],
  [
    "powerpoint",
    "PowerPoint",
    "Create one full-page image slide per PDF page.",
  ],
  ["csv", "CSV", "Export spatially grouped text rows as CSV."],
  ["json", "JSON", "Export page numbers, lines and text cells as JSON."],
  ["markdown", "Markdown", "Extract page text with Markdown headings."],
  ["epub", "EPUB", "Build a reflowable ebook from selectable text."],
  ["rtf", "RTF", "Export selectable page text as an editable RTF document."],
  [
    "svg",
    "SVG",
    "Package rendered pages as self-contained SVG images with embedded PNG content.",
  ],
];
const inbound = [
  ["jpg", "JPG", "Build a PDF from JPEG images."],
  ["png", "PNG", "Combine PNG images in an ordered PDF."],
  ["webp", "WebP", "Convert WebP images into PDF pages."],
  ["tiff", "TIFF", "Convert supported TIFF frames into PDF pages."],
  ["bmp", "BMP", "Convert BMP images into PDF pages."],
  [
    "heic",
    "HEIC",
    "Convert HEIC images where the browser provides an image decoder.",
  ],
  ["word", "Word", "Reflow DOCX paragraph and table text into a PDF."],
  [
    "excel",
    "Excel",
    "Print worksheet values from XLSX as a paginated text PDF.",
  ],
  [
    "powerpoint",
    "PowerPoint",
    "Reflow PPTX slide text into a PDF in presentation order.",
  ],
  ["html", "HTML", "Convert HTML text and headings to a paginated PDF."],
  ["txt", "TXT", "Paginate plain text as a PDF."],
  ["csv", "CSV", "Turn quoted CSV rows into a readable PDF."],
  [
    "markdown",
    "Markdown",
    "Paginate Markdown text with lightweight heading and list handling.",
  ],
  [
    "epub",
    "EPUB",
    "Extract ebook chapter text in spine order and create a PDF.",
  ],
  ["svg", "SVG", "Rasterize a standalone SVG into a PDF page."],
];
const ocr = [
  ["ocr-pdf", "OCR PDF", "Read scanned PDF pages into editable text."],
  [
    "scanned-pdf-to-searchable-pdf",
    "Scanned PDF to searchable PDF",
    "Create a searchable PDF with a visible scan and a positioned OCR text layer.",
  ],
  [
    "image-to-text",
    "Image to text",
    "Recognize text from images using local OCR.",
  ],
  [
    "pdf-to-editable-text",
    "PDF to editable text",
    "Recognize scanned text and review the result before export.",
  ],
  ["ocr-jpg-to-text", "OCR JPG to text", "Read printed text from JPEG images."],
  ["ocr-png-to-text", "OCR PNG to text", "Read printed text from PNG images."],
  [
    "ocr-tiff-to-text",
    "OCR TIFF to text",
    "Recognize printed text from TIFF frames.",
  ],
  [
    "table-ocr",
    "Table OCR",
    "Infer rows and column gaps from recognized word positions and export CSV.",
  ],
  [
    "multi-language-ocr",
    "Multi-language OCR",
    "Recognize English with Hindi, Kannada, or Marathi on-device.",
  ],
  ["english-ocr", "English OCR", "Transcribe printed English documents."],
  ["hindi-ocr", "Hindi OCR", "Transcribe printed Hindi and English documents."],
  [
    "kannada-ocr",
    "Kannada OCR",
    "Transcribe printed Kannada and English documents.",
  ],
  [
    "marathi-ocr",
    "Marathi OCR",
    "Transcribe printed Marathi and English documents.",
  ],
  [
    "receipt-ocr",
    "Receipt OCR",
    "Read receipt text and export an editable transcript.",
  ],
  [
    "invoice-ocr",
    "Invoice OCR",
    "Transcribe printed invoices for review and export.",
  ],
  [
    "ocr-text-export",
    "OCR text export",
    "Review and download a recognized text transcript.",
  ],
  [
    "document-scanner",
    "Document scanner",
    "Create a searchable PDF from local page images.",
  ],
];
export const pdfConvertTools = [
  ...outbound.map(([id, n, description]) => ({
    slug: "pdf-to-" + id,
    name: "PDF to " + n,
    description,
    group: "PDF Conversion",
  })),
  ...inbound.map(([id, n, description]) => ({
    slug: id + "-to-pdf",
    name: n + " to PDF",
    description,
    group: "PDF Conversion",
  })),
  ...ocr.map(([slug, name, description]) => ({
    slug,
    name,
    description,
    group: "PDF OCR",
  })),
];
export const isOcrTool = (slug: string) => ocr.some(([id]) => id === slug);
export const isImagePdfInput = (slug: string) =>
  [
    "jpg-to-pdf",
    "png-to-pdf",
    "webp-to-pdf",
    "tiff-to-pdf",
    "bmp-to-pdf",
    "heic-to-pdf",
    "svg-to-pdf",
  ].includes(slug);
